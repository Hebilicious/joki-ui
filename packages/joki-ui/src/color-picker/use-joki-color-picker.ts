/* Composable for JokiColorPicker: controlled/uncontrolled color state in the active space,
   XState interaction machine, 2D area and 1D channel slider interactions, gamut snapping on commit,
   form reset/fieldset-disabled observation, RTL detection, controller binding, and JokiField integration.

   Follows ui-sdk's color-picker primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/color-picker/{color-picker,color-picker-api,color-picker-parts}.ts
   and packages/core/src/foundation/direct-manipulation/area.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from "vue";
import { createActor } from "xstate";
import type { FieldControlBinding } from "../field/field-context.js";
import {
  dispatchNativeChange,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "../shared/form.js";
import { clamp } from "../shared/gauge.js";
import { isRightToLeft } from "../shared/roving-focus.js";
import type { Color } from "./color-convert.js";
import { formatColor, type ColorFormat } from "./color-format.js";
import { isInGamut, toGamut, type ColorGamut } from "./color-gamut.js";
import {
  areaGradient,
  blackColor,
  channelGradient,
  channelOf,
  colorIn,
  defaultAxes,
  inSpace,
  readChannel,
  shown,
  snapChannelValue,
  spaceOf,
  withChannel,
  type Channel,
  type ColorChannel,
  type ColorPickerSpace,
} from "./color-picker-channels.js";
import {
  attachColorPickerController,
  type ColorPickerChangeOptions,
  type ColorPickerController,
  type ColorPickerOrientation,
  type ColorPickerSliderState,
  type ColorPickerState,
  type ColorPickerValueChangeDetails,
  type ColorPickerValueChangeReason,
  type ColorPickerValueCommitDetails,
  type JokiColorPickerContext,
} from "./color-picker-context.js";
import {
  colorPickerMachine,
  type ColorPickerDragCommitPayload,
  type ColorPickerDragReason,
} from "./color-picker-machine.js";
import { isPrimaryPointerDown, startPointerDrag, type PointerDragHandle } from "./pointer-drag.js";

export interface JokiColorPickerOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly hiddenInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly field: FieldControlBinding | null;
  readonly modelValue: () => string | undefined;
  readonly defaultValue: () => string | undefined;
  readonly onUpdate: (value: string) => void;
  readonly onValueChange: (value: string, details: ColorPickerValueChangeDetails) => void;
  readonly onValueCommit: (value: string, details: ColorPickerValueCommitDetails) => void;
  readonly space: () => ColorPickerSpace | undefined;
  readonly format: () => ColorFormat | undefined;
  readonly gamut: () => ColorGamut | false | undefined;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly controller: () => ColorPickerController | undefined;
}

interface ChangeMeta {
  readonly reason: ColorPickerValueChangeReason;
  readonly event?: Event | undefined;
}

interface SetColorResult {
  readonly accepted: boolean;
  readonly changedValue: string | null;
}

function formatFor(space: ColorPickerSpace, format: ColorFormat | undefined): ColorFormat {
  return format ?? (space === "hsv" ? "hex" : space);
}

function percentOf(num: number, max: number): number {
  return max === 0 ? 0 : Math.round((num / max) * 1e4) / 100;
}

function formatValueText(num: number, spec: Channel): string {
  const decimals = spec.step < 1 ? String(spec.step).length - 2 : 0;
  const rounded = Number(num.toFixed(decimals));
  const clean = Object.is(rounded, -0) ? 0 : rounded;
  return spec.unit === "°" ? `${clean} degrees` : `${clean}${spec.unit}`;
}

export function useJokiColorPicker(options: JokiColorPickerOptions) {
  const space = computed<ColorPickerSpace>(() => spaceOf(options.space()));
  const format = computed<ColorFormat>(() => formatFor(space.value, options.format()));
  const gamut = computed<ColorGamut | false>(() => options.gamut() ?? "srgb");

  const initSpace = space.value;
  const initFormat = format.value;
  const initGamut = gamut.value;
  const given = options.modelValue() ?? options.defaultValue();
  const initColor = (given !== undefined ? colorIn(given, initSpace) : null) ?? blackColor(initSpace);
  const initValue = given ?? formatColor(shown(initColor, initGamut), initFormat);

  const initial = shallowRef<string>(options.defaultValue() ?? initValue);
  const internalValue = shallowRef<string>(initValue);
  const color = shallowRef<Color>(initColor);
  const formDisabled = shallowRef(false);
  const rtl = shallowRef(false);

  const value = computed<string>(() => options.modelValue() ?? internalValue.value);
  const disabled = computed(
    () => options.disabled() || (options.field?.disabled() ?? false) || formDisabled.value,
  );
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required() || (options.field?.required() ?? false));
  const locked = computed(() => disabled.value || readonly.value);
  const effectiveName = computed(() => options.name() ?? options.field?.name());
  const outOfGamut = computed(() => gamut.value !== false && !isInGamut(color.value, gamut.value));

  let stopped = false;
  let resetWatcher: FormResetWatcher | undefined;
  let stopFieldset: (() => void) | undefined;
  let detachController: (() => void) | undefined;
  let activeDrag: PointerDragHandle | null = null;
  let controlledCheckQueued = false;

  function stopActiveDrag(): void {
    activeDrag?.stop();
    activeDrag = null;
  }

  function scheduleControlledReconcile(): void {
    if (controlledCheckQueued) return;
    controlledCheckQueued = true;
    void nextTick().then(() => {
      controlledCheckQueued = false;
      if (stopped) return;
      const controlled = options.modelValue();
      if (controlled === undefined) return;
      if (controlled !== outputColor(color.value)) {
        const parsed = colorIn(controlled, space.value);
        if (parsed !== null) color.value = parsed;
        if (actor.getSnapshot().matches("dragging")) {
          actor.send({ type: "RECONCILE_DRAG", value: controlled });
        }
      }
    });
  }

  function shownColor(target: Color): Color {
    return shown(target, gamut.value);
  }

  function outputColor(target: Color): string {
    return formatColor(shownColor(target), format.value);
  }

  function syncHiddenInput(): void {
    const input = options.hiddenInput.value;
    if (input !== null && input.value !== value.value) {
      input.value = value.value;
    }
  }

  function snapOutOfGamut(): void {
    const activeGamut = gamut.value;
    if (activeGamut !== false && !isInGamut(color.value, activeGamut)) {
      color.value = toGamut(color.value, activeGamut);
    }
  }

  function emitCommit(
    startValue: string | null,
    lastChangedValue: string | null,
    meta: ChangeMeta,
  ): void {
    snapOutOfGamut();
    const committed = lastChangedValue ?? value.value;
    if (startValue === null || startValue === committed) return;
    options.onValueCommit(committed, {
      reason: meta.reason,
      event: meta.event,
      color: shownColor(color.value),
    });
    dispatchNativeChange(() => options.hiddenInput.value, () => !stopped, ["change"]);
  }

  function handleDragCommit(payload: ColorPickerDragCommitPayload): void {
    stopActiveDrag();
    if (stopped) return;
    emitCommit(payload.startValue, payload.lastChangedValue, {
      reason: payload.reason,
      event: payload.event,
    });
  }

  const actor = createActor(colorPickerMachine, {
    input: {
      onDragCommit: handleDragCommit,
      onCancelDrag: stopActiveDrag,
      onAbortEyeDropper: () => {},
    },
  });
  const snapshot = shallowRef(actor.getSnapshot());
  actor.subscribe((next) => {
    snapshot.value = next;
  });
  actor.start();
  if (locked.value) actor.send({ type: "LOCK" });

  const dragging = computed(() => snapshot.value.matches("dragging"));

  watch(
    locked,
    (isLocked) => {
      actor.send({ type: isLocked ? "LOCK" : "UNLOCK" });
    },
    { flush: "sync" },
  );

  watch(
    () => options.defaultValue(),
    (next) => {
      if (next !== undefined) initial.value = next;
    },
    { flush: "sync" },
  );

  watch(
    () => [options.modelValue(), space.value] as const,
    ([nextModelValue, nextSpace], [, prevSpace]) => {
      if (nextModelValue !== undefined) resetWatcher?.invalidate();
      const kept = nextSpace === prevSpace ? color.value : inSpace(color.value, nextSpace);
      if (nextModelValue === undefined) {
        if (kept !== color.value) color.value = kept;
        return;
      }
      if (nextModelValue === outputColor(kept)) {
        if (kept !== color.value) color.value = kept;
        return;
      }
      color.value = colorIn(nextModelValue, nextSpace) ?? kept;
    },
    { flush: "sync" },
  );

  watch(value, syncHiddenInput, { flush: "sync" });

  function setColor(nextColor: Color, meta: ChangeMeta, notify = true): SetColorResult {
    const currentValue = value.value;
    const nextValue = outputColor(nextColor);
    const before = color.value;
    color.value = nextColor;
    if (nextValue === currentValue) {
      return { accepted: true, changedValue: null };
    }
    let canceled = false;
    const details: ColorPickerValueChangeDetails = {
      reason: meta.reason,
      event: meta.event,
      color: shownColor(nextColor),
      get canceled() {
        return canceled;
      },
      cancel() {
        canceled = true;
      },
    };
    options.onValueChange(nextValue, details);
    if (canceled) {
      color.value = before;
      return { accepted: false, changedValue: null };
    }
    resetWatcher?.invalidate();
    if (options.modelValue() === undefined) {
      internalValue.value = nextValue;
    } else {
      scheduleControlledReconcile();
    }
    options.onUpdate(nextValue);
    if (notify) {
      dispatchNativeChange(() => options.hiddenInput.value, () => !stopped, ["input"]);
    }
    return { accepted: true, changedValue: nextValue };
  }

  function resolveAreaAxes(
    x: ColorChannel | undefined,
    y: ColorChannel | undefined,
  ): { readonly x: Channel; readonly y: Channel } {
    const activeSpace = space.value;
    return {
      x: channelOf(activeSpace, x ?? defaultAxes[activeSpace].x),
      y: channelOf(activeSpace, y ?? defaultAxes[activeSpace].y),
    };
  }

  function applyAreaValues(
    xVal: number,
    yVal: number,
    xSpec: Channel,
    ySpec: Channel,
    meta: ChangeMeta,
  ): SetColorResult {
    const nextX = snapChannelValue(xVal, xSpec);
    const nextY = snapChannelValue(yVal, ySpec);
    if (nextX === readChannel(color.value, xSpec) && nextY === readChannel(color.value, ySpec)) {
      return { accepted: false, changedValue: null };
    }
    const nextColor = withChannel(withChannel(color.value, xSpec, nextX), ySpec, nextY);
    return setColor(nextColor, meta);
  }

  function applyChannelValue(spec: Channel, nextVal: number, meta: ChangeMeta): SetColorResult {
    const snapped = snapChannelValue(nextVal, spec);
    if (snapped === readChannel(color.value, spec)) {
      return { accepted: false, changedValue: null };
    }
    return setColor(withChannel(color.value, spec, snapped), meta);
  }

  function areaPoint(
    el: HTMLElement,
    clientX: number,
    clientY: number,
    xSpec: Channel,
    ySpec: Channel,
  ): { readonly x: number; readonly y: number } {
    const rect = el.getBoundingClientRect();
    let fx = rect.width ? (clientX - rect.left) / rect.width : 0;
    if (isRightToLeft(el)) fx = 1 - fx;
    const fy = rect.height ? 1 - (clientY - rect.top) / rect.height : 0;
    return {
      x: clamp(fx, 0, 1) * xSpec.max,
      y: clamp(fy, 0, 1) * ySpec.max,
    };
  }

  function recordDragMove(result: SetColorResult, reason: ColorPickerDragReason, event: Event): void {
    if (result.changedValue !== null) {
      actor.send({
        type: "POINTER_MOVE",
        changedValue: result.changedValue,
        reason,
        event,
      });
    }
  }

  function preparePointerDrag(event: PointerEvent): boolean {
    if (!isPrimaryPointerDown(event) || locked.value) return false;
    if (
      activeDrag !== null &&
      activeDrag.down !== event &&
      activeDrag.down.pointerType === event.pointerType
    ) {
      actor.send({ type: "POINTER_CANCEL", event: activeDrag.down });
    }
    return activeDrag === null && !actor.getSnapshot().matches("dragging") && !actor.getSnapshot().matches("locked");
  }

  function handleAreaPointerDown(
    event: PointerEvent,
    el: HTMLElement,
    x: ColorChannel | undefined,
    y: ColorChannel | undefined,
  ): void {
    if (!preparePointerDrag(event)) return;
    event.preventDefault();
    const axes = resolveAreaAxes(x, y);
    actor.send({ type: "POINTER_DOWN", source: "area", startValue: value.value, event });
    if (!actor.getSnapshot().matches("dragging")) return;

    const initialPoint = areaPoint(el, event.clientX, event.clientY, axes.x, axes.y);
    recordDragMove(
      applyAreaValues(initialPoint.x, initialPoint.y, axes.x, axes.y, { reason: "track-press", event }),
      "track-press",
      event,
    );
    el.querySelector<HTMLElement>("[data-joki-color-area-thumb]")?.focus({ preventScroll: true });
    if (!actor.getSnapshot().matches("dragging")) return;

    activeDrag = startPointerDrag(el, event, {
      onMove(sample) {
        if (!actor.getSnapshot().matches("dragging")) return;
        const currentAxes = resolveAreaAxes(x, y);
        const pt = areaPoint(el, sample.x, sample.y, currentAxes.x, currentAxes.y);
        recordDragMove(
          applyAreaValues(pt.x, pt.y, currentAxes.x, currentAxes.y, { reason: "drag", event: sample.event }),
          "drag",
          sample.event,
        );
      },
      onEnd(endEvent, canceled) {
        activeDrag = null;
        actor.send({ type: canceled ? "POINTER_CANCEL" : "POINTER_END", event: endEvent });
      },
    });
  }

  function handleAreaKeyDown(
    event: KeyboardEvent,
    x: ColorChannel | undefined,
    y: ColorChannel | undefined,
  ): void {
    if (
      event.defaultPrevented ||
      !actor.getSnapshot().matches("idle") ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }
    const axes = resolveAreaAxes(x, y);
    const currentX = readChannel(color.value, axes.x);
    const currentY = readChannel(color.value, axes.y);
    const times = event.shiftKey ? 10 : 1;
    const isRtl = event.target instanceof Element && isRightToLeft(event.target);

    let nextX = currentX;
    let nextY = currentY;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowRight": {
        const sign = (event.key === "ArrowRight" ? 1 : -1) * (isRtl ? -1 : 1);
        nextX = currentX + sign * axes.x.step * times;
        break;
      }
      case "ArrowUp":
      case "ArrowDown":
        nextY = currentY + (event.key === "ArrowUp" ? 1 : -1) * axes.y.step * times;
        break;
      case "PageUp":
      case "PageDown":
        nextY = currentY + ((event.key === "PageUp" ? 1 : -1) * axes.y.max) / 10;
        break;
      case "Home":
        nextX = 0;
        break;
      case "End":
        nextX = axes.x.max;
        break;
      default:
        return;
    }

    event.preventDefault();
    const startValue = value.value;
    const result = applyAreaValues(nextX, nextY, axes.x, axes.y, { reason: "step-key", event });
    if (result.accepted) emitCommit(startValue, result.changedValue, { reason: "step-key", event });
  }

  function handleSliderPointerDown(
    event: PointerEvent,
    el: HTMLElement,
    channelName: ColorChannel | undefined,
    orientation: ColorPickerOrientation | undefined,
  ): void {
    if (!preparePointerDrag(event)) return;
    event.preventDefault();
    const vertical = orientation === "vertical";
    const isRtl = isRightToLeft(el);
    const rect = el.getBoundingClientRect();
    const valueAt = (clientX: number, clientY: number, spec: Channel): number => {
      const length = vertical ? rect.height : rect.width;
      let fraction = length ? (vertical ? rect.bottom - clientY : clientX - rect.left) / length : 0;
      if (!vertical && isRtl) fraction = 1 - fraction;
      return clamp(fraction, 0, 1) * spec.max;
    };

    actor.send({ type: "POINTER_DOWN", source: "slider", startValue: value.value, event });
    if (!actor.getSnapshot().matches("dragging")) return;

    const initialSpec = channelOf(space.value, channelName);
    recordDragMove(
      applyChannelValue(initialSpec, valueAt(event.clientX, event.clientY, initialSpec), {
        reason: "track-press",
        event,
      }),
      "track-press",
      event,
    );
    el.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true });
    if (!actor.getSnapshot().matches("dragging")) return;

    activeDrag = startPointerDrag(el, event, {
      onMove(sample) {
        if (!actor.getSnapshot().matches("dragging")) return;
        const spec = channelOf(space.value, channelName);
        recordDragMove(
          applyChannelValue(spec, valueAt(sample.x, sample.y, spec), { reason: "drag", event: sample.event }),
          "drag",
          sample.event,
        );
      },
      onEnd(endEvent, canceled) {
        activeDrag = null;
        actor.send({ type: canceled ? "POINTER_CANCEL" : "POINTER_END", event: endEvent });
      },
    });
  }

  function handleSliderKeyDown(event: KeyboardEvent, channelName: ColorChannel | undefined): void {
    if (
      event.defaultPrevented ||
      !actor.getSnapshot().matches("idle") ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }
    const spec = channelOf(space.value, channelName);
    const current = readChannel(color.value, spec);
    const isRtl = event.target instanceof Element && isRightToLeft(event.target);
    const stepDelta = spec.step * (event.shiftKey ? 10 : 1);

    let next: number;
    switch (event.key) {
      case "ArrowUp":
        next = current + stepDelta;
        break;
      case "ArrowDown":
        next = current - stepDelta;
        break;
      case "ArrowRight":
        next = current + (isRtl ? -stepDelta : stepDelta);
        break;
      case "ArrowLeft":
        next = current - (isRtl ? -stepDelta : stepDelta);
        break;
      case "PageUp":
        next = current + spec.max / 10;
        break;
      case "PageDown":
        next = current - spec.max / 10;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = spec.max;
        break;
      default:
        return;
    }

    event.preventDefault();
    const startValue = value.value;
    const result = applyChannelValue(spec, next, { reason: "step-key", event });
    if (result.accepted) emitCommit(startValue, result.changedValue, { reason: "step-key", event });
  }

  function setValue(nextText: string, changeOptions: ColorPickerChangeOptions = {}): boolean {
    const parsed = colorIn(nextText, space.value);
    if (parsed === null) return false;
    return setColor(
      parsed,
      { reason: changeOptions.reason ?? "imperative", event: changeOptions.event },
      false,
    ).accepted;
  }

  function focus(): void {
    const rootEl = options.root.value;
    if (rootEl === null) return;
    const target =
      rootEl.querySelector<HTMLElement>("[data-joki-color-area-thumb]") ??
      rootEl.querySelector<HTMLElement>('[role="slider"]') ??
      rootEl.querySelector<HTMLElement>('input:not([type="hidden"])');
    target?.focus();
  }

  function reset(): void {
    if (options.modelValue() !== undefined && options.defaultValue() === undefined) return;
    const parsed = colorIn(initial.value, space.value);
    if (parsed !== null) {
      setColor(parsed, { reason: "reset" }, false);
    }
    syncHiddenInput();
  }

  const publicApi = {
    getValue: () => value.value,
    setValue,
    focus,
  };

  watch(
    () => options.controller(),
    (controller) => {
      detachController?.();
      detachController = controller !== undefined ? attachColorPickerController(controller, publicApi) : undefined;
    },
    { immediate: true },
  );

  onMounted(() => {
    const rootEl = options.root.value;
    if (rootEl !== null) {
      rtl.value = isRightToLeft(rootEl);
      stopFieldset = watchFieldsetDisabled(rootEl, (next) => {
        formDisabled.value = next;
      });
      resetWatcher = watchFormReset(
        rootEl,
        () => options.hiddenInput.value?.form ?? rootEl.closest("form"),
        reset,
        syncHiddenInput,
      );
    }
    syncHiddenInput();
  });

  onBeforeUnmount(() => {
    stopped = true;
    stopActiveDrag();
    detachController?.();
    detachController = undefined;
    stopFieldset?.();
    stopFieldset = undefined;
    resetWatcher?.stop();
    resetWatcher = undefined;
    actor.stop();
  });

  const dataAttrs = computed(() => ({
    "data-disabled": disabled.value ? ("" as const) : undefined,
    "data-readonly": readonly.value ? ("" as const) : undefined,
    "data-required": required.value ? ("" as const) : undefined,
    "data-out-of-gamut": outOfGamut.value ? ("" as const) : undefined,
    "data-dragging": dragging.value ? ("" as const) : undefined,
  }));

  const pickerState = computed<ColorPickerState>(() => ({
    value: value.value,
    color: color.value,
    space: space.value,
    disabled: disabled.value,
    readonly: readonly.value,
    required: required.value,
    outOfGamut: outOfGamut.value,
  }));

  const rootAttrs = computed<Record<string, unknown>>(() => ({
    role: "group",
    ...dataAttrs.value,
    style: {
      "--joki-color-picker-color": formatColor(shownColor(color.value)),
    },
  }));

  const hiddenInputAttrs = computed<Record<string, unknown>>(() => ({
    type: "hidden",
    name: effectiveName.value,
    value: value.value,
    form: options.form(),
    disabled: disabled.value ? true : undefined,
  }));

  const context: JokiColorPickerContext = {
    ...publicApi,
    state: () => pickerState.value,
    color: () => color.value,
    space: () => space.value,
    gamut: () => gamut.value,
    rtl: () => rtl.value,
    disabled: () => disabled.value,
    readonly: () => readonly.value,
    required: () => required.value,
    outOfGamut: () => outOfGamut.value,
    dragging: () => dragging.value,
    resolveAreaAxes,
    areaAttrs(x, y) {
      const axes = resolveAreaAxes(x, y);
      const background = areaGradient(color.value, axes.x.name, axes.y.name, rtl.value);
      const style: Record<string, string> = {
        position: "relative",
        "touch-action": "none",
      };
      if (background !== undefined) {
        style["--joki-color-area-background"] = background;
      }
      return {
        ...dataAttrs.value,
        style,
        onPointerdown: (event: PointerEvent) => {
          const currentTarget = event.currentTarget;
          if (currentTarget instanceof HTMLElement) {
            handleAreaPointerDown(event, currentTarget, x, y);
          }
        },
      };
    },
    areaThumbAttrs(x, y) {
      const axes = resolveAreaAxes(x, y);
      const xVal = readChannel(color.value, axes.x);
      const yVal = readChannel(color.value, axes.y);
      const fx = axes.x.max === 0 ? 0 : xVal / axes.x.max;
      const fy = axes.y.max === 0 ? 0 : yVal / axes.y.max;
      return {
        role: "slider",
        tabindex: disabled.value ? -1 : 0,
        "aria-roledescription": "2D slider",
        "aria-valuemin": "0",
        "aria-valuemax": String(axes.x.max),
        "aria-valuenow": String(xVal),
        "aria-valuetext": `${axes.x.label} ${formatValueText(xVal, axes.x)}, ${axes.y.label} ${formatValueText(yVal, axes.y)}`,
        "aria-label": `${axes.x.label} and ${axes.y.label.toLowerCase()}`,
        "aria-disabled": disabled.value ? "true" : undefined,
        "aria-readonly": readonly.value ? "true" : undefined,
        "data-joki-color-area-thumb": "",
        ...dataAttrs.value,
        style: {
          position: "absolute",
          "inset-inline-start": `${percentOf(xVal, axes.x.max)}%`,
          top: `${Math.round((1 - fy) * 1e4) / 100}%`,
          "--joki-color-area-x": String(fx),
          "--joki-color-area-y": String(fy),
        },
        onKeydown: (event: KeyboardEvent) => handleAreaKeyDown(event, x, y),
      };
    },
    sliderState(channelName, orientation): ColorPickerSliderState {
      const spec = channelOf(space.value, channelName);
      return {
        ...pickerState.value,
        channel: spec.name,
        channelValue: readChannel(color.value, spec),
        orientation: orientation === "vertical" ? "vertical" : "horizontal",
      };
    },
    sliderAttrs(channelName, orientation) {
      const spec = channelOf(space.value, channelName);
      const vertical = orientation === "vertical";
      const direction = vertical ? "to top" : rtl.value ? "to left" : "to right";
      return {
        ...dataAttrs.value,
        "data-orientation": vertical ? "vertical" : "horizontal",
        "data-channel": spec.name,
        style: {
          position: "relative",
          "touch-action": "none",
          "--joki-color-slider-background": channelGradient(color.value, spec, direction),
        },
        onPointerdown: (event: PointerEvent) => {
          const currentTarget = event.currentTarget;
          if (currentTarget instanceof HTMLElement) {
            handleSliderPointerDown(event, currentTarget, channelName, orientation);
          }
        },
      };
    },
    sliderThumbAttrs(channelName, orientation) {
      const spec = channelOf(space.value, channelName);
      const val = readChannel(color.value, spec);
      const pct = percentOf(val, spec.max);
      const vertical = orientation === "vertical";
      return {
        role: "slider",
        tabindex: disabled.value ? -1 : 0,
        "aria-label": spec.label,
        "aria-valuemin": "0",
        "aria-valuemax": String(spec.max),
        "aria-valuenow": String(val),
        "aria-valuetext": formatValueText(val, spec),
        "aria-orientation": vertical ? "vertical" : "horizontal",
        "aria-disabled": disabled.value ? "true" : undefined,
        "aria-readonly": readonly.value ? "true" : undefined,
        ...dataAttrs.value,
        "data-orientation": vertical ? "vertical" : "horizontal",
        "data-channel": spec.name,
        style: {
          position: "absolute",
          ...(vertical ? { bottom: `${pct}%` } : { "inset-inline-start": `${pct}%` }),
          "--joki-color-slider-thumb-position": `${pct}%`,
        },
        onKeydown: (event: KeyboardEvent) => handleSliderKeyDown(event, channelName),
      };
    },
  };

  return {
    context,
    rootAttrs,
    hiddenInputAttrs,
    ...publicApi,
  };
}

// Composable for JokiSlider: controlled/uncontrolled single or multi-thumb state, XState drag/keyboard lifecycle,
// hidden form input submission/reset, SSR-safe locale formatting, and ARIA/CSS positioning attributes.
//
// The design follows ui-sdk's slider primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/slider/{slider,slider-api,slider-values}.ts and
// packages/core/src/foundation/drag-and-drop/pointer.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.

import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from "vue";
import { createActor } from "xstate";
import type { FieldControlBinding } from "../field/field-context.js";
import { watchFieldsetDisabled, watchFormReset, type FormResetWatcher } from "../shared/form.js";
import { resolvePageLocale, roundPercent, type GaugeFormat } from "../shared/gauge.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isRightToLeft } from "../shared/roving-focus.js";
import type {
  JokiSliderContext,
  SliderDataAttrs,
  SliderValueChangeDetails,
  SliderValueCommitDetails,
  SliderValueLabelDetails,
} from "./slider-context.js";
import { sliderMachine, type SliderValueChangeReason } from "./slider-machine.js";
import {
  formatSliderNumber,
  formatSubmittedValue,
  fractionAlong,
  keyTarget,
  moveThumb,
  normalizeValue,
  percentOf,
  resolveRange,
  sameSliderValue,
  shapeValue,
  stackAt,
  thumbBounds,
  thumbForDirection,
  thumbForPress,
  valueAt,
  valuesOf,
  type BoxRect,
  type SliderOrientation,
  type SliderValue,
} from "./slider-values.js";

const DRAG_THRESHOLD = 3;

const RANGE_INPUT_STYLE =
  "position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap";

const handledPresses = /* @__PURE__ */ new WeakSet<PointerEvent>();

function isSecondaryPointer(event: PointerEvent): boolean {
  return !event.isPrimary && event.pointerType !== "mouse" && event.pointerType !== "";
}

function swallowNextClick(doc: Document): void {
  const view = doc.defaultView ?? window;
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    doc.removeEventListener("click", swallow, true);
  };
  const forget = () => {
    doc.removeEventListener("click", swallow, true);
    doc.removeEventListener("pointerdown", forget, true);
  };
  doc.addEventListener("click", swallow, true);
  doc.addEventListener("pointerdown", forget, true);
  view.setTimeout(forget);
}

export interface JokiSliderOptions {
  readonly id: string;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly hiddenInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly field: FieldControlBinding | null;
  readonly modelValue: () => SliderValue | undefined;
  readonly defaultValue: () => SliderValue | undefined;
  readonly onUpdate: (value: SliderValue) => void;
  readonly onValueChange: (value: SliderValue, details: SliderValueChangeDetails) => void;
  readonly onValueCommit: (value: SliderValue, details: SliderValueCommitDetails) => void;
  readonly min: () => number | undefined;
  readonly max: () => number | undefined;
  readonly step: () => number | undefined;
  readonly largeStep: () => number | undefined;
  readonly minStepsBetweenThumbs: () => number | undefined;
  readonly orientation: () => SliderOrientation | undefined;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly format: () => GaugeFormat | undefined;
  readonly locale: () => string | undefined;
  readonly getValueLabel: () => ((value: number, details: SliderValueLabelDetails) => string) | undefined;
}

export function useJokiSlider(options: JokiSliderOptions) {
  const range = computed(() =>
    resolveRange({
      min: options.min(),
      max: options.max(),
      step: options.step(),
      largeStep: options.largeStep(),
      minStepsBetweenThumbs: options.minStepsBetweenThumbs(),
    }),
  );

  const initialDefault = () => {
    const raw = options.defaultValue();
    return normalizeValue(raw ?? options.modelValue() ?? range.value.min, range.value);
  };

  const initial = shallowRef<SliderValue>(initialDefault());
  const internalValue = shallowRef<SliderValue>(
    normalizeValue(options.modelValue() ?? options.defaultValue() ?? range.value.min, range.value),
  );
  const formDisabled = shallowRef(false);
  const pageLocale = shallowRef<string | null>(null);

  function readPreHydrationValue(): SliderValue | undefined {
    if (
      typeof document === "undefined" ||
      options.modelValue() !== undefined ||
      options.disabled() ||
      options.readonly() ||
      (options.field?.disabled() ?? false)
    ) {
      return undefined;
    }
    const base = internalValue.value;
    const current = valuesOf(base);
    const rangeNow = range.value;
    let next: readonly number[] = current;
    let changed = false;
    for (let index = 0; index < current.length; index++) {
      const id = index === 0 && options.field !== null && current.length <= 1 ? options.field.id : `${options.id}-thumb-${index}`;
      const el = document.getElementById(id);
      if (
        el instanceof HTMLInputElement &&
        el.type === "range" &&
        !el.matches(":disabled") &&
        el.defaultValue !== "" &&
        el.value !== el.defaultValue &&
        Number.isFinite(el.valueAsNumber)
      ) {
        const defaultNum = Number(el.defaultValue);
        const browserCorrected = Number.isFinite(defaultNum)
          ? moveThumb(current, index, defaultNum, rangeNow)[index]
          : undefined;
        if (el.valueAsNumber === browserCorrected) continue;
        const moved = moveThumb(next, index, el.valueAsNumber, rangeNow);
        if (!sameSliderValue(moved, next)) {
          next = moved;
          changed = true;
        }
      }
    }
    return changed ? shapeValue(next, base) : undefined;
  }

  const preHydrationValue = readPreHydrationValue();

  const actor = createActor(sliderMachine);
  const snapshot = shallowRef(actor.getSnapshot());
  actor.subscribe((next) => {
    snapshot.value = next;
  });
  actor.start();

  const trackEl = shallowRef<HTMLElement | null>(null);
  const thumbInputs = new Map<number, HTMLInputElement>();

  let resetWatcher: FormResetWatcher | undefined;
  let stopDragListeners: (() => void) | undefined;
  let stopped = false;

  watch(
    () => options.defaultValue(),
    (next) => {
      if (next !== undefined) initial.value = normalizeValue(next, range.value);
    },
    { flush: "sync" },
  );

  watch(
    () => options.modelValue(),
    () => {
      resetWatcher?.invalidate();
    },
    { flush: "sync" },
  );

  watch(
    range,
    (nextRange) => {
      if (options.modelValue() !== undefined) return;
      const clamped = normalizeValue(internalValue.value, nextRange);
      if (!sameSliderValue(clamped, internalValue.value)) internalValue.value = clamped;
    },
    { flush: "sync" },
  );

  const value = computed<SliderValue>(() => {
    const controlled = options.modelValue();
    return normalizeValue(controlled !== undefined ? controlled : internalValue.value, range.value);
  });

  const values = computed<readonly number[]>(() => valuesOf(value.value));
  const isRange = computed(() => values.value.length > 1);
  const orientation = computed<SliderOrientation>(() =>
    options.orientation() === "vertical" ? "vertical" : "horizontal",
  );
  const disabled = computed(() => options.disabled() || (options.field?.disabled() ?? false) || formDisabled.value);
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required());
  const locked = computed(() => disabled.value || readonly.value);
  const effectiveName = computed(() => options.name() ?? options.field?.name());
  const effectiveLocale = computed(() => options.locale() ?? pageLocale.value ?? "en-US");
  const submitted = computed(() => formatSubmittedValue(value.value));

  const dragging = computed(
    () => snapshot.value.matches("resolvingStack") || snapshot.value.matches("dragging"),
  );

  const dataAttrs = computed<SliderDataAttrs>(() => ({
    "data-orientation": orientation.value,
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
    "data-required": required.value ? "" : undefined,
    "data-dragging": dragging.value ? "" : undefined,
  }));

  function formatNumber(num: number): string {
    return formatSliderNumber(num, range.value.step, effectiveLocale.value, options.format());
  }

  function thumbValueText(num: number, index: number): string {
    const formatted = formatNumber(num);
    const getLabel = options.getValueLabel();
    if (getLabel === undefined) return formatted;
    return getLabel(num, {
      formatted,
      percent: percentOf(num, range.value),
      min: range.value.min,
      max: range.value.max,
      index,
    });
  }

  const formattedValue = computed(() => values.value.map(formatNumber).join(" – "));

  function thumbInputId(index: number): string {
    if (index === 0 && options.field !== null && !isRange.value) return options.field.id;
    return `${options.id}-thumb-${index}`;
  }

  const thumbInputIds = computed(() => values.value.map((_, index) => thumbInputId(index)).join(" "));

  function syncHiddenInput(): HTMLInputElement | null {
    const input = options.hiddenInput.value;
    if (input !== null && input.value !== submitted.value) {
      input.value = submitted.value;
    }
    return input;
  }

  function syncThumbInput(input: HTMLInputElement, index: number): void {
    const { lower, upper } = thumbBounds(values.value, index, range.value);
    const minStr = String(lower);
    const maxStr = String(upper);
    const stepStr = String(range.value.step);
    const valStr = String(values.value[index] ?? range.value.min);
    if (input.min !== minStr) input.min = minStr;
    if (input.max !== maxStr) input.max = maxStr;
    if (input.step !== stepStr) input.step = stepStr;
    if (input.value !== valStr) input.value = valStr;
  }

  function syncAllThumbInputs(): void {
    for (const [index, input] of thumbInputs) syncThumbInput(input, index);
  }

  watch(
    [values, range],
    () => {
      syncHiddenInput();
      syncAllThumbInputs();
    },
    { flush: "sync" },
  );

  function dispatchFormEvent(type: "input" | "change"): void {
    const input = syncHiddenInput();
    if (input === null || !input.isConnected) return;
    input.dispatchEvent(new Event(type, { bubbles: true, composed: type === "input" }));
  }

  function applyValues(
    next: readonly number[],
    reason: SliderValueChangeReason,
    event: Event | undefined,
    thumb: number | null,
    notify = true,
  ): boolean {
    if (next === values.value || sameSliderValue(next, values.value)) return false;
    resetWatcher?.invalidate();
    const shaped = shapeValue(next, value.value);
    let canceled = false;
    const details: SliderValueChangeDetails = {
      reason,
      thumb,
      event,
      get canceled() {
        return canceled;
      },
      cancel() {
        canceled = true;
      },
    };
    options.onValueChange(shaped, details);
    if (canceled) return false;
    if (options.modelValue() === undefined) internalValue.value = shaped;
    options.onUpdate(shaped);
    if (notify) dispatchFormEvent("input");
    return true;
  }

  function commitValue(
    start: SliderValue | null,
    reason: SliderValueChangeReason | null,
    event: Event | undefined,
    thumb: number | null,
    notify = true,
  ): void {
    if (start === null || reason === null) return;
    const current = value.value;
    if (sameSliderValue(start, current)) return;
    options.onValueCommit(current, { reason, thumb, event });
    if (notify) dispatchFormEvent("change");
  }

  function commitKeys(event?: Event): void {
    if (stopped) return;
    const snap = snapshot.value;
    if (!snap.matches("stepping")) return;
    const { startValue, activeThumb, lastEvent } = snap.context;
    actor.send({ type: "END_KEYS" });
    commitValue(startValue, "step-key", event ?? lastEvent, activeThumb);
  }

  function finishDrag(event: Event | undefined): void {
    stopDragListeners?.();
    stopDragListeners = undefined;
    if (stopped) return;
    const snap = snapshot.value;
    if (!snap.matches("resolvingStack") && !snap.matches("dragging")) return;
    const { startValue, reason, activeThumb } = snap.context;
    actor.send({ type: "END_DRAG" });
    commitValue(startValue, reason, event, activeThumb);
  }

  watch(
    locked,
    (isLocked) => {
      if (!isLocked) return;
      const snap = snapshot.value;
      if (snap.matches("resolvingStack") || snap.matches("dragging")) {
        finishDrag(snap.context.lastEvent);
      } else if (snap.matches("stepping")) {
        commitKeys();
      }
    },
    { flush: "sync" },
  );

  function focusThumb(index = 0): void {
    thumbInputs.get(index)?.focus({ preventScroll: true });
  }

  function handleDragMove(pressed: number, event: PointerEvent): void {
    const snap = snapshot.value;
    if (snap.matches("resolvingStack")) {
      const target = pressed - snap.context.offset;
      const baseIndex = snap.context.stack[0] ?? 0;
      const direction = Math.sign(target - (values.value[baseIndex] ?? range.value.min));
      if (direction === 0) return;
      const chosen = thumbForDirection(snap.context.stack, direction);
      const moved = applyValues(moveThumb(values.value, chosen, target, range.value), "drag", event, chosen);
      actor.send({ type: "RESOLVE_STACK", thumb: chosen, moved, event });
      focusThumb(chosen);
      return;
    }
    if (snap.matches("dragging") && snap.context.activeThumb !== null) {
      const target = pressed - snap.context.offset;
      const thumb = snap.context.activeThumb;
      const moved = applyValues(moveThumb(values.value, thumb, target, range.value), "drag", event, thumb);
      actor.send({ type: "DRAG_MOVE", moved, event });
    }
  }

  function handlePointerDown(event: PointerEvent, host: HTMLElement): void {
    if (stopped || handledPresses.has(event)) return;
    if (event.button !== 0 || isSecondaryPointer(event) || event.defaultPrevented || locked.value) return;

    if (dragging.value) {
      if (snapshot.value.context.pointerType === event.pointerType) {
        finishDrag(event);
      } else {
        return;
      }
    }
    if (snapshot.value.matches("stepping")) commitKeys(event);

    handledPresses.add(event);
    event.preventDefault();

    const measureTarget = trackEl.value ?? host;
    const rect: BoxRect = measureTarget.getBoundingClientRect();
    const rtl = isRightToLeft(host);
    const vertical = orientation.value === "vertical";
    const toValue = (x: number, y: number) => valueAt(fractionAlong({ x, y }, rect, { rtl, vertical }), range.value);

    const targetEl = event.target instanceof Element ? event.target : null;
    const thumbEl = targetEl?.closest<HTMLElement>("[data-joki-slider-thumb]") ?? null;
    const pressedThumb =
      thumbEl !== null && (options.root.value?.contains(thumbEl) ?? host.contains(thumbEl))
        ? Number(thumbEl.dataset.index ?? 0)
        : null;

    const pressed = toValue(event.clientX, event.clientY);
    const startValue = value.value;
    let index: number | null;
    let stack: readonly number[];
    let offset = 0;
    let moved = false;

    if (pressedThumb !== null) {
      stack = stackAt(values.value, pressedThumb);
      index = stack.length > 1 ? null : pressedThumb;
      offset = pressed - (values.value[pressedThumb] ?? range.value.min);
    } else {
      ({ index, stack } = thumbForPress(values.value, pressed));
      if (index !== null) {
        moved = applyValues(moveThumb(values.value, index, pressed, range.value), "track-press", event, index);
      }
    }

    const focusIndex = index ?? stack[0] ?? 0;
    actor.send({
      type: "START_PRESS",
      pointerType: event.pointerType,
      thumb: index,
      stack,
      offset,
      startValue,
      reason: "track-press",
      moved,
      event,
    });
    focusThumb(focusIndex);

    const doc = host.ownerDocument;
    const view = doc.defaultView ?? window;
    const pointerId = event.pointerId;
    const downX = event.clientX;
    const downY = event.clientY;
    let dragged = false;
    let frame = 0;
    let pendingEvent: PointerEvent | null = null;

    try {
      host.setPointerCapture(pointerId);
    } catch {
      // Synthetic PointerEvents have no active pointer to capture.
    }

    const flush = () => {
      frame = 0;
      const moveEvent = pendingEvent;
      if (moveEvent === null) return;
      pendingEvent = null;
      handleDragMove(toValue(moveEvent.clientX, moveEvent.clientY), moveEvent);
    };

    const stopListeners = () => {
      if (frame !== 0) view.cancelAnimationFrame(frame);
      frame = 0;
      pendingEvent = null;
      doc.removeEventListener("pointermove", onMove);
      doc.removeEventListener("pointerup", onUp);
      doc.removeEventListener("pointercancel", onCancel);
      if (host.hasPointerCapture?.(pointerId)) {
        try {
          host.releasePointerCapture(pointerId);
        } catch {
          // Pointer capture may already have been released by the browser.
        }
      }
    };

    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      if (moveEvent.pointerType === "mouse" && moveEvent.buttons === 0) {
        flush();
        finishDrag(moveEvent);
        return;
      }
      if (
        !dragged &&
        (Math.abs(moveEvent.clientX - downX) >= DRAG_THRESHOLD ||
          Math.abs(moveEvent.clientY - downY) >= DRAG_THRESHOLD)
      ) {
        dragged = true;
      }
      pendingEvent = moveEvent;
      if (frame === 0) frame = view.requestAnimationFrame(flush);
    };

    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      flush();
      if (dragged) swallowNextClick(doc);
      finishDrag(upEvent);
    };

    const onCancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      flush();
      finishDrag(cancelEvent);
    };

    doc.addEventListener("pointermove", onMove);
    doc.addEventListener("pointerup", onUp);
    doc.addEventListener("pointercancel", onCancel);
    stopDragListeners = stopListeners;
  }

  function handleKeydown(event: KeyboardEvent, index: number, input: HTMLInputElement): void {
    if (stopped || event.defaultPrevented || isInputMethodKeydown(event) || disabled.value) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const current = values.value[index] ?? range.value.min;
    const target = keyTarget(
      event.key,
      { shiftKey: event.shiftKey, rtl: isRightToLeft(input), orientation: orientation.value },
      current,
      thumbBounds(values.value, index, range.value),
      range.value,
    );
    if (target === null) return;
    event.preventDefault();
    if (readonly.value || dragging.value) return;
    if (snapshot.value.matches("stepping") && snapshot.value.context.activeThumb !== index) {
      commitKeys(event);
    }
    const startValue = value.value;
    const moved = applyValues(moveThumb(values.value, index, target, range.value), "step-key", event, index);
    actor.send({ type: "KEY_STEP", thumb: index, startValue, moved, event });
  }

  function handleRangeInput(event: Event, index: number, input: HTMLInputElement): void {
    if (stopped) return;
    if (!locked.value && !dragging.value) {
      const startValue = value.value;
      const moved = applyValues(
        moveThumb(values.value, index, input.valueAsNumber, range.value),
        "accessibility-adjust",
        event,
        index,
        false,
      );
      actor.send({ type: "ADJUST", thumb: index, moved });
      commitValue(startValue, "accessibility-adjust", event, index, false);
    }
    syncThumbInput(input, index);
  }

  function reset(): void {
    if (options.modelValue() !== undefined && options.defaultValue() === undefined) return;
    const target = normalizeValue(initial.value, range.value);
    if (!sameSliderValue(value.value, target)) {
      applyValues(valuesOf(target), "reset", undefined, null, false);
    }
    syncHiddenInput();
    syncAllThumbInputs();
  }

  function thumbStyle(index: number): Record<string, string | number | undefined> {
    const percent = percentOf(values.value[index] ?? range.value.min, range.value);
    const snap = snapshot.value;
    const isActive = dragging.value && snap.context.activeThumb === index;
    const zIndex = isActive ? 2 : snap.context.lastThumb === index ? 1 : undefined;
    if (orientation.value === "vertical") {
      return {
        position: "absolute",
        bottom: `${percent}%`,
        left: "50%",
        translate: "-50% 50%",
        "z-index": zIndex,
        "--joki-slider-thumb-position": `${percent}%`,
      };
    }
    return {
      position: "absolute",
      "inset-inline": `calc(${percent}% - 50%) calc(50% - ${percent}%)`,
      "margin-inline": "auto",
      "justify-self": "center",
      top: "50%",
      translate: "0 -50%",
      "z-index": zIndex,
      "--joki-slider-thumb-position": `${percent}%`,
    };
  }

  function rangeStyle(): Record<string, string | number> {
    const all = values.value;
    const start = all.length > 1 ? percentOf(all[0] ?? range.value.min, range.value) : 0;
    const end = percentOf(all[all.length - 1] ?? range.value.min, range.value);
    const size = roundPercent(Math.max(0, end - start));
    if (orientation.value === "vertical") {
      return {
        position: "absolute",
        bottom: `${start}%`,
        height: `${size}%`,
        left: "0",
        right: "0",
        "--joki-slider-range-start": `${start}%`,
        "--joki-slider-range-size": `${size}%`,
      };
    }
    return {
      position: "absolute",
      "inset-inline-start": `${start}%`,
      width: `${size}%`,
      top: "0",
      bottom: "0",
      "--joki-slider-range-start": `${start}%`,
      "--joki-slider-range-size": `${size}%`,
    };
  }

  let stopFieldset: (() => void) | undefined;

  onMounted(() => {
    const root = options.root.value;
    pageLocale.value = resolvePageLocale(root) ?? null;
    if (preHydrationValue !== undefined && options.modelValue() === undefined) {
      internalValue.value = preHydrationValue;
      options.onUpdate(preHydrationValue);
    }
    syncHiddenInput();
    syncAllThumbInputs();
    if (root !== null) {
      stopFieldset = watchFieldsetDisabled(root, (next) => {
        formDisabled.value = next;
      });
      resetWatcher = watchFormReset(
        root,
        () => options.hiddenInput.value?.form ?? root.closest("form"),
        reset,
      );
    }
  });

  onBeforeUnmount(() => {
    stopped = true;
    stopDragListeners?.();
    stopDragListeners = undefined;
    stopFieldset?.();
    stopFieldset = undefined;
    resetWatcher?.stop();
    resetWatcher = undefined;
    actor.stop();
  });

  const rootAttrs = computed<Record<string, unknown>>(() => ({
    role: "group",
    id: options.field !== null && isRange.value ? `${options.id}-group` : undefined,
    ...dataAttrs.value,
  }));

  const hiddenInputAttrs = computed<Record<string, unknown>>(() => ({
    type: "hidden",
    name: effectiveName.value,
    value: submitted.value,
    form: options.form(),
    disabled: disabled.value ? true : undefined,
  }));

  const context: JokiSliderContext = {
    id: options.id,
    value: () => value.value,
    values: () => values.value,
    isRange: () => isRange.value,
    orientation: () => orientation.value,
    disabled: () => disabled.value,
    readonly: () => readonly.value,
    required: () => required.value,
    dragging: () => dragging.value,
    formattedValue: () => formattedValue.value,
    thumbInputIds: () => thumbInputIds.value,
    dataAttrs: () => dataAttrs.value,
    thumbField: () => (isRange.value ? null : options.field),
    control: () => ({
      ...dataAttrs.value,
      style: { "touch-action": "none" },
      onPointerdown: (event: PointerEvent) => {
        const currentTarget = event.currentTarget;
        if (currentTarget instanceof HTMLElement) handlePointerDown(event, currentTarget);
      },
    }),
    track: () => ({
      ...dataAttrs.value,
      style: { position: "relative", "touch-action": "none" },
      onPointerdown: (event: PointerEvent) => {
        const currentTarget = event.currentTarget;
        if (currentTarget instanceof HTMLElement) handlePointerDown(event, currentTarget);
      },
    }),
    rangeAttrs: () => ({
      ...dataAttrs.value,
      style: rangeStyle(),
    }),
    valueAttrs: () => ({
      for: thumbInputIds.value,
      "aria-live": "off",
      ...dataAttrs.value,
    }),
    thumbValue: (index) => values.value[index] ?? range.value.min,
    thumbPercent: (index) => percentOf(values.value[index] ?? range.value.min, range.value),
    thumbAttrs: (index) => ({
      ...dataAttrs.value,
      "data-joki-slider-thumb": "",
      "data-index": String(index),
      "data-dragging": dragging.value && snapshot.value.context.activeThumb === index ? "" : undefined,
      style: thumbStyle(index),
    }),
    thumbInputAttrs: (index, fieldAttrs) => {
      const current = values.value[index] ?? range.value.min;
      const { lower, upper } = thumbBounds(values.value, index, range.value);
      const isThumbDragging = dragging.value && snapshot.value.context.activeThumb === index;
      return {
        ...fieldAttrs,
        type: "range",
        id: thumbInputId(index),
        min: String(lower),
        max: String(upper),
        step: String(range.value.step),
        value: String(current),
        "aria-valuemin": String(lower),
        "aria-valuemax": String(upper),
        "aria-valuenow": String(current),
        "aria-valuetext": thumbValueText(current, index),
        "aria-orientation": orientation.value,
        disabled: disabled.value ? true : undefined,
        "aria-readonly": readonly.value ? "true" : undefined,
        "data-disabled": disabled.value ? "" : undefined,
        "data-readonly": readonly.value ? "" : undefined,
        "data-dragging": isThumbDragging ? "" : undefined,
        style: RANGE_INPUT_STYLE,
        onKeydown: (event: KeyboardEvent) => {
          const target = event.currentTarget;
          if (target instanceof HTMLInputElement) handleKeydown(event, index, target);
        },
        onKeyup: (event: KeyboardEvent) => commitKeys(event),
        onFocusout: () => commitKeys(),
        onInput: (event: Event) => {
          const target = event.currentTarget;
          if (target instanceof HTMLInputElement) handleRangeInput(event, index, target);
        },
      };
    },
    registerTrack: (el) => {
      trackEl.value = el;
    },
    registerThumbInput: (index, el) => {
      if (el === null) {
        thumbInputs.delete(index);
      } else {
        thumbInputs.set(index, el);
        syncThumbInput(el, index);
      }
    },
    focus: focusThumb,
  };

  return {
    context,
    rootAttrs,
    hiddenInputAttrs,
    focus: focusThumb,
  };
}

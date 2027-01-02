// Number input composable: reactive value/text synchronization, locale-aware formatting and
// parsing, keyboard/wheel/press-and-hold stepping via XState, JokiField integration, and a hidden
// native input for raw form submission, validation, fieldset disabling, and reset.
//
// The design follows ui-sdk's number-input component (https://github.com/vercel-labs/ui,
// packages/core/src/components/number-input/number-input.ts and number-input-api.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  shallowRef,
  useId,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import { createActor } from "xstate";
import type { FieldControlBinding } from "../field/field-context.js";
import { watchFieldsetDisabled, watchFormReset, type FormResetWatcher } from "../shared/form.js";
import { clamp, resolvePageLocale } from "../shared/gauge.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import {
  displayOptions,
  formatNumber,
  inputModeFor,
  isPartialNumber,
  parseNumber,
} from "./number-format.js";
import {
  numberInputMachine,
  type CommitPayload,
  type HoldEndPayload,
  type HoldInputKind,
  type HoldTickPayload,
  type NumberInputValueChangeDetails,
  type NumberInputValueCommitDetails,
  type NumberInputValueChangeReason,
} from "./number-input-machine.js";
import type { NumberInputButtonBinding, NumberInputContext } from "./number-input-context.js";
import {
  atBound,
  computeSteppedValue,
  maxOnGrid,
  resolveNumberSettings,
  snapToStep,
  stepFromKey,
  stepSizeFromModifiers,
  type NumberStepSize,
} from "./number-math.js";

const BUTTON_STYLE = "user-select:none;-webkit-user-select:none;touch-action:manipulation";

export interface JokiNumberInputOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly hiddenInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly field: FieldControlBinding | null;
  readonly modelValue: () => number | null | undefined;
  readonly defaultValue: () => number | null | undefined;
  readonly min: () => number | undefined;
  readonly max: () => number | undefined;
  readonly step: () => number | undefined;
  readonly largeStep: () => number | undefined;
  readonly smallStep: () => number | undefined;
  readonly format: () => Intl.NumberFormatOptions | undefined;
  readonly locale: () => string | undefined;
  readonly wheel: () => boolean;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly onUpdateModelValue: (value: number | null) => void;
  readonly onValueChange: (value: number | null, details: NumberInputValueChangeDetails) => void;
  readonly onValueCommit: (value: number | null, details: NumberInputValueCommitDetails) => void;
}

export interface JokiNumberInputReturn {
  readonly context: NumberInputContext;
  readonly value: ComputedRef<number | null>;
  readonly disabled: ComputedRef<boolean>;
  readonly readonly: ComputedRef<boolean>;
  readonly required: ComputedRef<boolean>;
  readonly rootAttrs: ComputedRef<Record<string, unknown>>;
  readonly hiddenInputAttrs: ComputedRef<Record<string, unknown>>;
  readonly focus: () => void;
}

function normalizeInitial(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function detectPlatform(): "ios" | "android" | "other" {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    return "ios";
  }
  if (/Android/i.test(ua)) return "android";
  return "other";
}

function formatHiddenValue(value: number | null): string {
  return value === null ? "" : String(value);
}

export function useJokiNumberInput(options: JokiNumberInputOptions): JokiNumberInputReturn {
  const generatedId = useId();
  const baseControlId = options.field?.id ?? `joki-number-input-${generatedId}`;
  const customControlId = shallowRef<string | undefined>(undefined);
  const controlId = computed(() => customControlId.value ?? baseControlId);
  const syncControlId = (id: string | undefined): void => {
    customControlId.value = id;
  };

  const settings = computed(() =>
    resolveNumberSettings({
      min: options.min(),
      max: options.max(),
      step: options.step(),
      largeStep: options.largeStep(),
      smallStep: options.smallStep(),
      format: options.format(),
    }),
  );

  const range = computed(() => ({
    min: settings.value.min,
    max: settings.value.max,
    step: settings.value.step,
  }));

  const pageLocale = shallowRef<string | null>(null);
  const platform = shallowRef<"ios" | "android" | "other">("other");
  const formDisabled = shallowRef(false);
  const inputElement = shallowRef<HTMLInputElement | null>(null);

  const activeLocale = computed(() => options.locale() ?? pageLocale.value ?? "en-US");
  const activeFormat = computed(() =>
    displayOptions(options.format(), settings.value.step, settings.value.smallStep),
  );
  const formatKey = computed(() =>
    JSON.stringify([options.format() ?? null, activeLocale.value, settings.value.step, settings.value.smallStep]),
  );

  const initialControlled = options.modelValue();
  const initialValue = shallowRef<number | null>(
    normalizeInitial(options.defaultValue() !== undefined ? options.defaultValue() : initialControlled),
  );
  const localValue = shallowRef<number | null>(
    normalizeInitial(initialControlled !== undefined ? initialControlled : options.defaultValue()),
  );

  watch(
    () => options.defaultValue(),
    (next) => {
      initialValue.value = normalizeInitial(next !== undefined ? next : initialControlled);
    },
    { flush: "sync" },
  );

  const value = computed<number | null>(() => {
    const controlled = options.modelValue();
    return controlled !== undefined ? normalizeInitial(controlled) : localValue.value;
  });

  const disabled = computed(
    () => options.disabled() || (options.field?.disabled() ?? false) || formDisabled.value,
  );
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required());
  const isLocked = computed(() => disabled.value || readonly.value);
  const resolvedName = computed(() => options.name() ?? options.field?.name());

  const display = (val: number | null): string =>
    formatNumber(val, activeLocale.value, activeFormat.value);

  const text = shallowRef<string>(display(value.value));

  let resetWatcher: FormResetWatcher | undefined;
  let holdListenersCleanup: (() => void) | undefined;
  let holdBlockedCheck: (() => boolean) | undefined;

  function cleanupHoldListeners(): void {
    holdListenersCleanup?.();
    holdListenersCleanup = undefined;
    holdBlockedCheck = undefined;
  }

  function syncInputDom(): void {
    const el = inputElement.value;
    if (el !== null && el.value !== text.value) {
      el.value = text.value;
    }
  }

  function syncHiddenDom(val: number | null = value.value): void {
    const hidden = options.hiddenInput.value;
    if (hidden !== null) {
      const next = formatHiddenValue(val);
      if (hidden.value !== next) hidden.value = next;
    }
  }

  function dispatchFormEvent(type: "input" | "change", expectedValue: number | null): void {
    void nextTick().then(() => {
      if (value.value !== expectedValue) return;
      const hidden = options.hiddenInput.value;
      if (hidden === null || !hidden.isConnected) return;
      hidden.dispatchEvent(new Event(type, { bubbles: true, composed: type === "input" }));
    });
  }

  function finishCommit(payload: CommitPayload): void {
    const { pending, startValue, event } = payload;
    if (pending === null) return;
    const committedValue = options.modelValue() === undefined ? value.value : pending.next;
    if (startValue === committedValue) return;
    const commitEvent =
      event !== undefined && pending.event !== undefined && event.constructor === pending.event.constructor
        ? event
        : pending.event;
    options.onValueCommit(committedValue, {
      reason: pending.reason,
      event: commitEvent,
    });
    dispatchFormEvent("change", committedValue);
  }

  let disposed = false;
  const actor = createActor(numberInputMachine, {
    input: {
      onCommit: finishCommit,
      onHoldTick: handleHoldTick,
      onHoldEnd: handleHoldEnd,
      onHoldCleanup: cleanupHoldListeners,
    },
  });
  actor.start();

  const send: typeof actor.send = (event) => {
    if (!disposed) actor.send(event);
  };

  onScopeDispose(() => {
    disposed = true;
    cleanupHoldListeners();
    actor.stop();
  });

  function isTextDirty(): boolean {
    return actor.getSnapshot().context.textDirty;
  }

  function effectiveValue(): number | null {
    const current = value.value;
    const optimistic = actor.getSnapshot().context.optimistic;
    if (optimistic !== null && current === optimistic.fromProp) {
      return optimistic.requested;
    }
    return current;
  }

  function canStep(direction: 1 | -1, step = settings.value.step): boolean {
    return !isLocked.value && !atBound(effectiveValue(), range.value, direction, step);
  }

  function currentNumber(): number | null {
    if (!isTextDirty()) return effectiveValue();
    if (text.value.trim() === "") return null;
    return parseNumber(text.value, activeLocale.value, activeFormat.value) ?? effectiveValue();
  }

  function showFormattedValue(val: number | null = value.value): void {
    text.value = display(val);
    syncInputDom();
  }

  function applyValueChange(
    next: number | null,
    reason: NumberInputValueChangeReason,
    event?: Event,
    trackPending = true,
  ): boolean {
    const before = effectiveValue();
    if (before === next) return false;

    let canceled = false;
    const details: NumberInputValueChangeDetails = {
      reason,
      event,
      get canceled() {
        return canceled;
      },
      cancel() {
        canceled = true;
      },
    };
    options.onValueChange(next, details);
    if (details.canceled) return false;

    resetWatcher?.invalidate();
    localValue.value = next;
    const isControlled = options.modelValue() !== undefined;
    const propBefore = value.value;
    options.onUpdateModelValue(next);
    if (isControlled && value.value !== next) {
      send({ type: "SET_OPTIMISTIC", requested: next, fromProp: propBefore });
      void nextTick().then(() => {
        if (disposed) return;
        const stillSame = actor.getSnapshot().context.optimistic?.requested === next;
        send({ type: "CLEAR_OPTIMISTIC", requested: next });
        if (stillSame && value.value !== next) {
          syncHiddenDom();
          if (!isTextDirty()) showFormattedValue(value.value);
        }
      });
    } else {
      send({ type: "CLEAR_OPTIMISTIC" });
    }
    syncHiddenDom(next);
    options.field?.checkValidity();

    if (trackPending) {
      send({ type: "RECORD_CHANGE", before, next, reason, event });
    }
    if (reason !== "input-change" && reason !== "reset") {
      dispatchFormEvent("input", next);
    }
    return true;
  }

  function stepBy(
    steps: number,
    size: NumberStepSize,
    reason: NumberInputValueChangeReason,
    event?: Event,
    trackPending = true,
  ): boolean {
    const direction: 1 | -1 = steps >= 0 ? 1 : -1;
    const effectiveStep = size === "small" ? settings.value.smallStep : settings.value.step;
    if (!canStep(direction, effectiveStep)) return false;
    const next = computeSteppedValue(currentNumber(), steps, size, settings.value);
    const changed = applyValueChange(next, reason, event, trackPending);
    send({ type: "CLEAR_DIRTY" });
    showFormattedValue(changed ? next : effectiveValue());
    return changed;
  }

  function handleHoldTick(payload: HoldTickPayload): void {
    const isBlocked = holdBlockedCheck;
    if (isBlocked === undefined || isBlocked()) {
      send({ type: "HOLD_STOP" });
      return;
    }
    if (!payload.inside) return;
    const size = stepSizeFromModifiers(payload);
    const reason: NumberInputValueChangeReason =
      payload.direction > 0 ? "increment-press" : "decrement-press";
    const changed = stepBy(payload.direction, size, reason, payload.event);
    const effectiveStep = size === "small" ? settings.value.smallStep : settings.value.step;
    if (!changed || isBlocked() || !canStep(payload.direction, effectiveStep)) {
      send({ type: "HOLD_STOP" });
    }
  }

  function handleHoldEnd(payload: HoldEndPayload): void {
    if (payload.tap) {
      const size = stepSizeFromModifiers(payload);
      const reason: NumberInputValueChangeReason =
        payload.direction > 0 ? "increment-press" : "decrement-press";
      const before = effectiveValue();
      const changed = stepBy(payload.direction, size, reason, payload.event, false);
      if (changed) {
        finishCommit({
          startValue: payload.pending === null ? before : payload.startValue,
          pending: { next: localValue.value, reason, event: payload.event },
          event: payload.event,
        });
        return;
      }
    }
    finishCommit({
      startValue: payload.startValue,
      pending: payload.pending,
      event: payload.event,
    });
  }

  function handleBeforeInput(event: InputEvent): void {
    if (event.defaultPrevented || event.isComposing || !event.inputType.startsWith("insert") || event.data === null) {
      return;
    }
    const el = inputElement.value;
    if (el === null) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const candidate = el.value.slice(0, start) + event.data + el.value.slice(end);
    if (
      !isPartialNumber(candidate, activeLocale.value, activeFormat.value, {
        allowNegative: settings.value.min < 0,
      })
    ) {
      event.preventDefault();
    }
  }

  function handleType(nextText: string, event?: Event): void {
    if (isLocked.value) return;
    send({ type: "START_EDIT" });
    text.value = nextText;
    if (nextText.trim() === "") {
      applyValueChange(null, "input-change", event);
      return;
    }
    const parsed = parseNumber(nextText, activeLocale.value, activeFormat.value);
    if (parsed !== null && parsed >= settings.value.min && parsed <= settings.value.max) {
      applyValueChange(parsed, "input-change", event);
    }
  }

  function commitText(event?: Event): void {
    if (isLocked.value) return;
    if (!isTextDirty()) {
      showFormattedValue(effectiveValue());
      send({ type: "COMMIT_NOW", event });
      return;
    }
    const raw = text.value;
    const isEmpty = raw.trim() === "";
    const parsed = isEmpty ? null : parseNumber(raw, activeLocale.value, activeFormat.value);
    const current = effectiveValue();
    const next =
      parsed !== null
        ? snapToStep(clamp(parsed, settings.value.min, settings.value.max), range.value)
        : isEmpty
          ? null
          : current;
    const changed = next !== current && applyValueChange(next, "input-commit", event);
    showFormattedValue(changed ? next : current);
    send({ type: "COMMIT_NOW", event });
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    if (event.key === "Enter") {
      commitText(event);
      return;
    }
    const move = stepFromKey(event);
    if (move === null) return;
    if (!("bound" in move)) {
      event.preventDefault();
      if (stepBy(move.direction, move.size, "step-key", event)) {
        send({ type: "START_KEY_STEP" });
      }
      return;
    }
    const bound = move.bound === "min" ? settings.value.min : maxOnGrid(range.value);
    if (!Number.isFinite(bound) || isLocked.value) return;
    event.preventDefault();
    const changed = applyValueChange(bound, "step-key", event);
    send({ type: "CLEAR_DIRTY" });
    showFormattedValue(changed ? bound : effectiveValue());
    send({ type: "START_KEY_STEP" });
  }

  function handleKeyup(event: KeyboardEvent): void {
    send({ type: "KEY_UP", event });
  }

  function handleWheel(event: WheelEvent): void {
    const el = inputElement.value;
    if (
      event.defaultPrevented ||
      !options.wheel() ||
      el === null ||
      el.ownerDocument.activeElement !== el ||
      event.ctrlKey
    ) {
      return;
    }
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY === 0) return;
    event.preventDefault();
    const direction: 1 | -1 = event.deltaY < 0 ? 1 : -1;
    if (stepBy(direction, stepSizeFromModifiers(event), "wheel", event)) {
      send({ type: "WHEEL_STEP", event });
    }
  }

  function handleReset(): void {
    send({ type: "RESET" });
    const target = initialValue.value;
    const changed = applyValueChange(target, "reset", undefined, false);
    showFormattedValue(changed ? target : value.value);
    syncHiddenDom();
  }

  watch(
    () => options.modelValue(),
    (next) => {
      send({ type: "CLEAR_OPTIMISTIC" });
      resetWatcher?.invalidate();
      if (next === undefined) return;
      const normalized = normalizeInitial(next);
      localValue.value = normalized;
      syncHiddenDom();
      const typed =
        text.value.trim() === ""
          ? null
          : parseNumber(text.value, activeLocale.value, activeFormat.value);
      if (typed !== normalized) {
        send({ type: "CLEAR_DIRTY" });
        showFormattedValue(normalized);
      }
    },
    { flush: "sync" },
  );

  watch(
    formatKey,
    () => {
      if (!isTextDirty()) showFormattedValue(effectiveValue());
    },
    { flush: "sync" },
  );

  let cleanupInputListeners: (() => void) | undefined;

  function registerInput(el: HTMLInputElement | null): void {
    cleanupInputListeners?.();
    cleanupInputListeners = undefined;
    inputElement.value = el;
    if (el === null) return;

    const hasPreHydrationEdit = el.hasAttribute("value") && el.value !== el.defaultValue;
    const preHydrationText = el.value;
    platform.value = detectPlatform();
    if (pageLocale.value === null) {
      pageLocale.value = resolvePageLocale(el) ?? null;
    }
    if (hasPreHydrationEdit) {
      handleType(preHydrationText);
      if (!el.matches(":focus")) commitText();
    } else {
      syncInputDom();
    }

    el.addEventListener("wheel", handleWheel, { passive: false });
    el.addEventListener("beforeinput", handleBeforeInput);
    cleanupInputListeners = () => {
      el.removeEventListener("wheel", handleWheel);
      el.removeEventListener("beforeinput", handleBeforeInput);
    };
  }

  let cleanupRoot: (() => void) | undefined;

  onMounted(() => {
    const rootEl = options.root.value;
    const hiddenEl = options.hiddenInput.value;
    const targetEl = hiddenEl ?? rootEl;
    if (rootEl !== null && pageLocale.value === null) {
      pageLocale.value = resolvePageLocale(rootEl) ?? null;
    }
    syncHiddenDom();
    if (targetEl === null) return;

    resetWatcher = watchFormReset(
      targetEl,
      () => hiddenEl?.form ?? inputElement.value?.form ?? rootEl?.closest("form") ?? null,
      handleReset,
    );
    const stopFieldset = watchFieldsetDisabled(targetEl, (next) => {
      formDisabled.value = next;
    });
    cleanupRoot = () => {
      resetWatcher?.stop();
      resetWatcher = undefined;
      stopFieldset();
    };
  });

  onBeforeUnmount(() => {
    cleanupInputListeners?.();
    cleanupInputListeners = undefined;
    cleanupRoot?.();
    cleanupRoot = undefined;
  });

  function useStepperButton(buttonOptions: {
    readonly direction: 1 | -1;
    readonly element: Readonly<ShallowRef<HTMLElement | null>>;
    readonly disabled: () => boolean;
    readonly as: () => PolymorphicAs;
  }): NumberInputButtonBinding {
    const { direction, element, disabled: ownDisabled, as } = buttonOptions;
    const reason: NumberInputValueChangeReason = direction > 0 ? "increment-press" : "decrement-press";

    const isAtBound = computed(() => atBound(value.value, range.value, direction));
    const isBlocked = computed(() => ownDisabled() || isLocked.value || isAtBound.value);

    const blockedNow = (): boolean => {
      const el = element.value;
      return isBlocked.value || (el !== null && el.hasAttribute("disabled"));
    };

    watch(isBlocked, (blocked) => {
      if (blocked && holdBlockedCheck === blockedNow) {
        send({ type: "HOLD_STOP" });
      }
    });

    function onPointerdown(event: PointerEvent): void {
      const el = element.value;
      const secondary = !event.isPrimary && event.pointerType !== "mouse";
      if (event.defaultPrevented || event.button !== 0 || secondary || el === null || blockedNow()) {
        return;
      }

      event.preventDefault();

      const inputKind: HoldInputKind =
        event.pointerType === "touch" ? "touch" : event.pointerType === "pen" ? "pen" : "mouse";
      let settled = false;
      if (inputKind === "mouse") {
        inputElement.value?.focus({ preventScroll: true });
        const size = stepSizeFromModifiers(event);
        const changed = stepBy(direction, size, reason, event);
        const effectiveStep = size === "small" ? settings.value.smallStep : settings.value.step;
        settled = !changed || blockedNow() || !canStep(direction, effectiveStep);
      }

      send({
        type: "HOLD_START",
        direction,
        input: inputKind,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        event,
        settled,
      });

      const doc = el.ownerDocument;
      const view = doc.defaultView ?? window;
      const rect = el.getBoundingClientRect();
      const pointerId = event.pointerId;

      const finish = (endEvent: Event, canceled: boolean) => {
        send({ type: "HOLD_END", event: endEvent, canceled });
      };

      const onPointerMove = (move: PointerEvent) => {
        if (move.pointerId !== pointerId) return;
        if (move.pointerType === "mouse" && move.buttons === 0) {
          finish(move, false);
          return;
        }
        const inside =
          move.clientX >= rect.left &&
          move.clientX <= rect.right &&
          move.clientY >= rect.top &&
          move.clientY <= rect.bottom;
        send({
          type: "HOLD_MOVE",
          inside,
          shiftKey: move.shiftKey,
          altKey: move.altKey,
        });
      };

      const onPointerUp = (up: PointerEvent) => {
        if (up.pointerId === pointerId) finish(up, false);
      };

      const onPointerCancel = (cancel: PointerEvent) => {
        if (cancel.pointerId === pointerId) finish(cancel, true);
      };

      const onEscape = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key !== "Escape") return;
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        finish(keyEvent, true);
      };

      const onWindowBlur = (blurEvent: FocusEvent) => finish(blurEvent, true);

      const onContextMenu = (menuEvent: MouseEvent) => {
        if (inputKind !== "mouse") menuEvent.preventDefault();
      };

      doc.addEventListener("pointermove", onPointerMove);
      doc.addEventListener("pointerup", onPointerUp);
      doc.addEventListener("pointercancel", onPointerCancel);
      doc.addEventListener("keydown", onEscape, true);
      doc.addEventListener("contextmenu", onContextMenu);
      view.addEventListener("blur", onWindowBlur);

      holdBlockedCheck = blockedNow;
      holdListenersCleanup = () => {
        doc.removeEventListener("pointermove", onPointerMove);
        doc.removeEventListener("pointerup", onPointerUp);
        doc.removeEventListener("pointercancel", onPointerCancel);
        doc.removeEventListener("keydown", onEscape, true);
        doc.removeEventListener("contextmenu", onContextMenu);
        view.removeEventListener("blur", onWindowBlur);
      };
    }

    function onClick(event: MouseEvent): void {
      if (event.detail !== 0 || event.defaultPrevented || blockedNow()) return;
      stepBy(direction, stepSizeFromModifiers(event), reason, event);
      send({ type: "COMMIT_NOW", event });
    }

    onBeforeUnmount(() => {
      if (holdBlockedCheck === blockedNow) {
        send({ type: "HOLD_STOP" });
      }
    });

    const attrs = computed<Record<string, unknown>>(() => {
      const isButtonTag = isTag(as(), "button");
      const blocked = isBlocked.value;
      return {
        type: isButtonTag ? "button" : undefined,
        role: isButtonTag ? undefined : "button",
        tabindex: -1,
        "aria-controls": controlId.value,
        disabled: isButtonTag && (ownDisabled() || (blocked && !readonly.value)) ? "" : undefined,
        "aria-disabled": blocked ? "true" : undefined,
        "data-disabled": blocked ? "" : undefined,
        "data-readonly": readonly.value ? "" : undefined,
        "data-required": required.value ? "" : undefined,
        "data-at-bound": isAtBound.value ? "" : undefined,
        style: BUTTON_STYLE,
        onPointerdown,
        onClick,
      };
    });

    return {
      disabled: isBlocked,
      atBound: isAtBound,
      attrs,
    };
  }

  const rootAttrs = computed<Record<string, unknown>>(() => ({
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
    "data-required": required.value ? "" : undefined,
  }));

  const ariaValueText = computed<string | undefined>(() => {
    const current = value.value;
    if (current === null) return undefined;
    const formatted = display(current);
    return formatted !== "" && formatted !== String(current) ? formatted : undefined;
  });

  const inputAttrs = computed<Record<string, unknown>>(() => ({
    id: controlId.value,
    type: "text",
    role: "spinbutton",
    ...(typeof document === "undefined" ? { value: text.value } : {}),
    form: options.form(),
    inputmode: inputModeFor({
      min: settings.value.min,
      step: settings.value.step,
      locale: activeLocale.value,
      format: options.format(),
      platform: platform.value,
    }),
    autocomplete: "off",
    autocorrect: "off",
    spellcheck: "false",
    required: required.value ? "" : undefined,
    disabled: disabled.value ? "" : undefined,
    readonly: readonly.value ? "" : undefined,
    "aria-valuenow": value.value === null ? undefined : String(value.value),
    "aria-valuemin": Number.isFinite(settings.value.min) ? String(settings.value.min) : undefined,
    "aria-valuemax": Number.isFinite(settings.value.max) ? String(settings.value.max) : undefined,
    "aria-valuetext": ariaValueText.value,
    "aria-disabled": disabled.value ? "true" : undefined,
    "aria-readonly": readonly.value ? "true" : undefined,
    "aria-required": required.value ? "true" : undefined,
    ...rootAttrs.value,
    onInput: (event: Event) => {
      if (event.target instanceof HTMLInputElement) {
        handleType(event.target.value, event);
      }
    },
    onKeydown: handleKeydown,
    onKeyup: handleKeyup,
    onFocusout: (event: FocusEvent) => commitText(event),
  }));

  const hiddenInputAttrs = computed<Record<string, unknown>>(() => ({
    type: "hidden",
    name: resolvedName.value,
    value: formatHiddenValue(value.value),
    form: options.form(),
    disabled: disabled.value ? "" : undefined,
  }));

  const focus = (): void => {
    inputElement.value?.focus();
  };

  const context: NumberInputContext = {
    syncControlId,
    registerInput,
    inputAttrs,
    useStepperButton,
  };

  return {
    context,
    value,
    disabled,
    readonly,
    required,
    rootAttrs,
    hiddenInputAttrs,
    focus,
  };
}

// OTP input composable for JokiOtpInput: single invisible <input> overlay, slot selection,
// paste/IME normalization, undo-preserving multi-char inserts, dynamic tooShort validation,
// password-manager badge push-aside, and JokiField integration.
//
// Designed from Vercel's ui-sdk otp-input primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/otp-input/otp-input.ts and otp-input-api.ts, commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor and XState v6.

import {
  computed,
  mergeProps,
  onScopeDispose,
  shallowRef,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import { createActor, type EventFromLogic } from "xstate";
import { useFieldControl } from "../field/field-context.js";
import { watchFieldsetDisabled, watchFormReset, type FormResetWatcher } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import {
  attachOtpInputController,
  createOtpValueChangeDetails,
  type OtpInputChangeOptions,
  type OtpInputCompleteDetails,
  type OtpInputController,
  type OtpInputFamily,
  type OtpInputMode,
  type OtpInputPublicApi,
  type OtpInputState,
  type OtpInputStateAttrs,
  type OtpInputTextAlign,
  type OtpInputValueChangeDetails,
  type OtpInputValueChangeReason,
} from "./otp-input-context.js";
import { otpInputMachine } from "./otp-input-machine.js";
import {
  cleanCode,
  finiteLength,
  fitsPattern,
  focusSelection,
  inputModeFor,
  insertCode,
  isValidCode,
  keySelection,
  maskChar,
  pastedCode,
  patternAttribute,
  pressSelection,
  rootDataState,
  slotSelection,
  slotsOf,
  type OtpInputPattern,
  type OtpSelection,
} from "./otp-input-model.js";

export interface JokiOtpInputOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly control: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly modelValue: () => string | undefined;
  readonly defaultValue: () => string | undefined;
  readonly length: () => number | undefined;
  readonly pattern: () => OtpInputPattern | undefined;
  readonly inputMode: () => OtpInputMode | undefined;
  readonly textAlign: () => OtpInputTextAlign | undefined;
  readonly mask: () => boolean | string | undefined;
  readonly autoComplete: () => string | undefined;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly controller: () => OtpInputController | undefined;
  readonly attrs: Record<string, unknown>;
  readonly onUpdateModelValue: (value: string) => void;
  readonly onValueChange: (value: string, details: OtpInputValueChangeDetails) => void;
  readonly onComplete: (value: string, details: OtpInputCompleteDetails) => void;
}

export interface JokiOtpInputResult extends OtpInputPublicApi {
  readonly family: OtpInputFamily;
  readonly state: ComputedRef<OtpInputState>;
  readonly rootBindings: ComputedRef<Record<string, unknown>>;
  readonly inputBindings: ComputedRef<Record<string, unknown>>;
}

const INPUT_FORWARDED_ATTRS = new Set([
  "id",
  "autofocus",
  "aria-label",
  "aria-labelledby",
  "aria-describedby",
  "aria-invalid",
]);

const PASSWORD_MANAGER_BADGES =
  "[data-lastpass-icon-root], com-1password-button, [data-dashlanecreated]";
const DEFAULT_BADGE_SPACE = 40;
const CONTROL_SELECTOR = "[data-joki-otp-control]";
const TRANSPARENT_HIGHLIGHT =
  "background:transparent!important;color:transparent!important;-webkit-text-fill-color:transparent!important;box-shadow:none!important";

const hiddenHighlightRoots = new WeakSet<Document | ShadowRoot>();

function hideNativeHighlights(root: Node): void {
  if (!(root instanceof Document || root instanceof ShadowRoot)) return;
  if (hiddenHighlightRoots.has(root)) return;
  if (typeof CSSStyleSheet === "undefined" || !("adoptedStyleSheets" in root)) return;
  hiddenHighlightRoots.add(root);
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(
    [
      `${CONTROL_SELECTOR}::selection{${TRANSPARENT_HIGHLIGHT}}`,
      `${CONTROL_SELECTOR}:autofill{${TRANSPARENT_HIGHLIGHT}}`,
    ].join("\n"),
  );
  try {
    sheet.insertRule(`${CONTROL_SELECTOR}:-webkit-autofill{${TRANSPARENT_HIGHLIGHT}}`);
  } catch {
    // Engines without `:-webkit-autofill` ignore only this rule.
  }
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}

function asNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isFocused(el: HTMLElement): boolean {
  const root = el.getRootNode();
  return (root instanceof Document || root instanceof ShadowRoot) && root.activeElement === el;
}

function isRtl(el: Element): boolean {
  return el.ownerDocument.defaultView?.getComputedStyle(el).direction === "rtl";
}

function reasonOf(event: Event): OtpInputValueChangeReason {
  const inputType = event instanceof InputEvent ? event.inputType : "";
  if (inputType === "historyUndo") return "undo";
  if (inputType === "historyRedo") return "redo";
  return "input-change";
}

function keepsValueOnReset(
  modelValue: string | undefined,
  defaultValue: string | undefined,
): boolean {
  return modelValue !== undefined && defaultValue === undefined;
}

function readBadgeSpace(root: HTMLElement): number {
  const raw = root.ownerDocument.defaultView
    ?.getComputedStyle(root)
    .getPropertyValue("--joki-otp-badge-space")
    .trim();
  if (!raw) return DEFAULT_BADGE_SPACE;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_BADGE_SPACE;
}

export function useJokiOtpInput(options: JokiOtpInputOptions): JokiOtpInputResult {
  const field = useFieldControl();

  const length = computed(() => finiteLength(options.length()));
  const pattern = computed<OtpInputPattern>(() => options.pattern() ?? "digits");
  const textAlign = computed<OtpInputTextAlign>(() => options.textAlign() ?? "start");
  const autoComplete = computed(() => options.autoComplete() ?? "one-time-code");
  const resolvedMaskChar = computed(() => maskChar(options.mask() ?? false));
  const isControlled = () => options.modelValue() !== undefined;

  const initialControlled = options.modelValue();
  const initialDefault = options.defaultValue();
  const initialCleanValue = cleanCode(
    initialControlled ?? initialDefault ?? "",
    pattern.value,
    length.value,
  );

  const fieldsetDisabled = shallowRef(false);
  const tooShort = shallowRef(false);
  const pushBadge = shallowRef(false);
  const registeredSlots = new Map<HTMLElement, () => number>();

  let writing = false;
  let inserting:
    | { readonly reason: OtpInputValueChangeReason; readonly event: Event; handled: boolean }
    | undefined;
  let resetWatcher: FormResetWatcher | undefined;
  let badgeFrame: number | null = null;

  const actor = createActor(otpInputMachine, {
    input: {
      initialValue: initialCleanValue,
      onOwnerSettled: () => syncElement(true),
    },
  });
  actor.start();
  const snapshot = shallowRef(actor.getSnapshot());
  const subscription = actor.subscribe((next) => {
    snapshot.value = next;
  });
  let disposed = false;

  function send(event: EventFromLogic<typeof otpInputMachine>): void {
    if (!disposed) actor.send(event);
  }

  onScopeDispose(() => {
    disposed = true;
    cancelBadgeFrame();
    subscription.unsubscribe();
    actor.stop();
  });

  const uncontrolledValue = computed(() => snapshot.value.context.uncontrolledValue);
  const selection = computed(() => snapshot.value.context.selection);
  const focused = computed(() => snapshot.value.matches({ interaction: "focused" }));

  const isAfterDelete = () =>
    actor.getSnapshot().matches({ interaction: { focused: "afterDelete" } });
  const isComposingState = () =>
    actor.getSnapshot().matches({ interaction: { focused: "composing" } });
  const isAwaitingOwner = () =>
    actor.getSnapshot().matches({ controlledSync: "awaitingOwner" });

  const currentValue = computed(() => {
    const raw = options.modelValue();
    return cleanCode(raw ?? uncontrolledValue.value, pattern.value, length.value);
  });

  const disabled = computed(
    () => options.disabled() || (field?.disabled() ?? false) || fieldsetDisabled.value,
  );
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required() || (field?.required() ?? false));
  const editable = () => !disabled.value && !readonly.value;
  const complete = computed(() => currentValue.value.length === length.value);
  const filled = computed(() => currentValue.value.length > 0);
  const dataState = computed(() => rootDataState(currentValue.value, length.value));

  const slots = computed(() =>
    slotsOf(currentValue.value, length.value, focused.value ? selection.value : null),
  );

  const state = computed<OtpInputState>(() => ({
    value: currentValue.value,
    slots: slots.value,
    focused: focused.value,
    complete: complete.value,
    disabled: disabled.value,
    readonly: readonly.value,
    required: required.value,
  }));

  function withWriting(fn: () => void): void {
    writing = true;
    try {
      fn();
    } finally {
      writing = false;
    }
  }

  function setSelection(next: OtpSelection): void {
    const current = actor.getSnapshot().context.selection;
    if (current.start === next.start && current.end === next.end) return;
    send({ type: "SET_SELECTION", selection: next });
  }

  function select(
    el: HTMLInputElement,
    next: OtpSelection,
    direction?: "forward" | "backward",
  ): void {
    el.setSelectionRange(next.start, next.end, direction);
    setSelection({ start: next.start, end: next.end });
  }

  function checkLength(): void {
    const el = options.control.value;
    if (el !== null) tooShort.value = el.validity.tooShort;
  }

  function emitChange(
    value: string,
    reason: OtpInputValueChangeReason,
    event?: Event,
  ): boolean {
    const details = createOtpValueChangeDetails(reason, event);
    options.onValueChange(value, details);
    if (details.canceled) return false;
    options.onUpdateModelValue(value);
    return true;
  }

  function emitComplete(
    value: string,
    reason: OtpInputValueChangeReason,
    event?: Event,
  ): void {
    if (value.length !== length.value || reason === "reset" || reason === "restore") return;
    options.onComplete(value, { reason, event });
  }

  function syncElement(forceSettled = false, syncCaret = false): void {
    const el = options.control.value;
    const value = currentValue.value;
    if (el === null) return;
    if ((!forceSettled && isAwaitingOwner()) || isComposingState()) return;
    if (el.value !== value) {
      withWriting(() => {
        el.value = value;
      });
      tooShort.value = false;
      if (isFocused(el)) {
        select(el, focusSelection(value.length, length.value));
      }
      return;
    }
    if (syncCaret && isFocused(el)) {
      select(el, focusSelection(value.length, length.value));
    }
  }

  function syncSelection(el: HTMLInputElement): void {
    if (!isFocused(el)) return;
    const current: OtpSelection = {
      start: el.selectionStart ?? 0,
      end: el.selectionEnd ?? 0,
    };
    const deleted = isAfterDelete() && current.start === current.end;
    const next = deleted
      ? null
      : slotSelection(
          current,
          actor.getSnapshot().context.selection,
          el.value.length,
          length.value,
        );
    if (next !== null) {
      select(el, next, next.direction);
    } else {
      setSelection(current);
    }
  }

  function restore(el: HTMLInputElement, value: string): void {
    const inserted = el.value.length - value.length;
    const caret = Math.max(0, (el.selectionStart ?? el.value.length) - Math.max(0, inserted));
    withWriting(() => {
      el.value = value;
    });
    el.setSelectionRange(caret, caret);
  }

  function write(
    value: string,
    reason: OtpInputValueChangeReason,
    event?: Event,
  ): boolean {
    const code = cleanCode(value, pattern.value, length.value);
    const previous = currentValue.value;
    const el = options.control.value;
    const domMatches = el === null || el.value === code;
    if (code === previous && domMatches) {
      checkLength();
      return false;
    }
    if (code === previous) {
      syncElement(true);
      checkLength();
      return false;
    }
    if (!emitChange(code, reason, event)) {
      syncElement(true);
      checkLength();
      return false;
    }
    resetWatcher?.invalidate();
    if (!isControlled()) {
      send({ type: "SET_UNCONTROLLED_VALUE", value: code });
      syncElement(true, true);
    } else {
      send({ type: "AWAIT_OWNER" });
    }
    checkLength();
    emitComplete(code, reason, event);
    return true;
  }

  function insert(
    el: HTMLInputElement,
    value: string,
    reason: OtpInputValueChangeReason,
    event: Event,
  ): void {
    const pending = { reason, event, handled: false };
    inserting = pending;
    try {
      el.setSelectionRange(0, el.value.length);
      el.ownerDocument.execCommand?.("insertText", false, value);
      if (!pending.handled) {
        el.value = value;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    } finally {
      inserting = undefined;
    }
  }

  function insertMany(
    el: HTMLInputElement,
    text: string,
    reason: OtpInputValueChangeReason,
    event: Event,
  ): void {
    if (!editable()) return;
    const code = pastedCode(text, pattern.value);
    if (code === null) return;
    const baseValue = isAwaitingOwner() ? el.value : currentValue.value;
    const currentSelection: OtpSelection = {
      start: el.selectionStart ?? baseValue.length,
      end: el.selectionEnd ?? baseValue.length,
    };
    const next = insertCode(baseValue, currentSelection, code, length.value);
    if (next !== baseValue) {
      insert(el, next, reason, event);
    }
  }

  function handleTyped(el: HTMLInputElement, event: Event): void {
    if (writing) return;
    if (inserting !== undefined) inserting.handled = true;
    const inputType = event instanceof InputEvent ? event.inputType : "";
    const composingEvent = event instanceof InputEvent && event.isComposing;
    if (composingEvent && !isComposingState()) {
      send({ type: "COMPOSITION_START" });
    }
    const composing = composingEvent || isComposingState();
    if (inputType.startsWith("delete")) {
      send({ type: "DELETE_INPUT" });
    } else if (inputType !== "") {
      send({ type: "NON_DELETE_INPUT" });
    }

    const previous = currentValue.value;
    let next = el.value;
    if (next !== previous && !isValidCode(next, pattern.value, length.value)) {
      if (composing) return;
      const cleaned = pastedCode(next, pattern.value);
      next = cleaned !== null && cleaned.length <= length.value ? cleaned : previous;
      restore(el, next);
    }
    if (next !== previous) {
      const { reason, event: cause } = inserting ?? { reason: reasonOf(event), event };
      resetWatcher?.invalidate();
      if (emitChange(next, reason, cause)) {
        if (!isControlled()) {
          send({ type: "SET_UNCONTROLLED_VALUE", value: next });
        } else {
          send({ type: "AWAIT_OWNER" });
        }
        emitComplete(next, reason, cause);
      } else if (!composing) {
        restore(el, previous);
      }
    }
    checkLength();
    syncSelection(el);
  }

  function slotIndexAt(el: HTMLInputElement, event: MouseEvent): number | null {
    const hits = el.ownerDocument.elementsFromPoint?.(event.clientX, event.clientY) ?? [];
    for (const hit of hits) {
      if (!(hit instanceof HTMLElement)) continue;
      const getIndex = registeredSlots.get(hit);
      if (getIndex !== undefined) return getIndex();
    }
    return null;
  }

  function pressSlot(el: HTMLInputElement, event: MouseEvent): void {
    send({ type: "PRESS_SLOT" });
    if (disabled.value) return;
    const index = slotIndexAt(el, event);
    if (index === null) return;
    if (event.type === "mousedown") {
      event.preventDefault();
      el.focus();
    }
    select(el, pressSelection(index, el.value.length, length.value));
  }

  function checkBadge(el: HTMLInputElement): void {
    const root = options.root.value;
    if (root === null || !el.ownerDocument.querySelector(PASSWORD_MANAGER_BADGES)) {
      pushBadge.value = false;
      return;
    }
    const view = el.ownerDocument.defaultView;
    const space = readBadgeSpace(root);
    pushBadge.value = view === null || root.getBoundingClientRect().right + space <= view.innerWidth;
  }

  function cancelBadgeFrame(): void {
    if (badgeFrame !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(badgeFrame);
    }
    badgeFrame = null;
  }

  function handleBeforeInput(event: InputEvent): void {
    const el = options.control.value;
    if (el === null || inserting !== undefined) return;
    const type = event.inputType;
    if (!type.startsWith("insert")) return;
    if (type === "insertCompositionText" || type === "insertFromPaste") return;
    if (!editable()) {
      event.preventDefault();
      return;
    }
    const text = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
    if (text.length <= 1 && fitsPattern(text, pattern.value)) return;
    event.preventDefault();
    insertMany(el, text, "input-change", event);
  }

  function handlePaste(event: ClipboardEvent): void {
    const el = options.control.value;
    if (el === null || !editable()) return;
    const text = event.clipboardData?.getData("text/plain");
    if (!text) return;
    event.preventDefault();
    insertMany(el, text, "paste", event);
  }

  function handleInput(event: Event): void {
    const el = options.control.value;
    if (el !== null) handleTyped(el, event);
  }

  function handleCompositionStart(): void {
    send({ type: "COMPOSITION_START" });
  }

  function handleCompositionEnd(event: CompositionEvent): void {
    send({ type: "COMPOSITION_END" });
    const el = options.control.value;
    if (el !== null) handleTyped(el, event);
  }

  function handleFocus(): void {
    const el = options.control.value;
    if (el === null) return;
    const initialSelection = focusSelection(el.value.length, length.value);
    send({ type: "FOCUS", selection: initialSelection });
    select(el, initialSelection);
    cancelBadgeFrame();
    if (typeof requestAnimationFrame === "function") {
      badgeFrame = requestAnimationFrame(() => {
        badgeFrame = null;
        const currentEl = options.control.value;
        if (currentEl !== null && isFocused(currentEl)) checkBadge(currentEl);
      });
    }
  }

  function handleBlur(): void {
    cancelBadgeFrame();
    send({ type: "BLUR" });
  }

  function handleKeyDown(event: KeyboardEvent): void {
    const el = options.control.value;
    if (el === null) return;
    if (event.key !== "Backspace" && event.key !== "Delete") {
      send({ type: "KEY_MOVE" });
    }
    if (isInputMethodKeydown(event)) return;
    if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    const next = keySelection(
      event.key,
      actor.getSnapshot().context.selection,
      el.value.length,
      length.value,
      isRtl(el),
    );
    if (next === null) return;
    event.preventDefault();
    select(el, next);
  }

  function handlePointerDown(event: PointerEvent): void {
    send({ type: "SET_POINTER_TYPE", pointerType: event.pointerType });
  }

  function handleMouseDown(event: MouseEvent): void {
    const el = options.control.value;
    if (el === null) return;
    if (actor.getSnapshot().context.lastPointerType === "mouse" && event.button === 0) {
      pressSlot(el, event);
    }
  }

  function handleClick(event: MouseEvent): void {
    const el = options.control.value;
    if (el === null) return;
    if (actor.getSnapshot().context.lastPointerType !== "mouse") {
      pressSlot(el, event);
    }
  }

  function handleSelect(): void {
    const el = options.control.value;
    if (el !== null) syncSelection(el);
  }

  function handleFormReset(): void {
    const el = options.control.value;
    if (el === null) return;
    if (keepsValueOnReset(options.modelValue(), options.defaultValue())) {
      syncElement(true, true);
      checkLength();
      return;
    }
    const target = cleanCode(options.defaultValue() ?? "", pattern.value, length.value);
    write(target, "reset");
    if (isFocused(el)) {
      select(el, focusSelection(el.value.length, length.value));
    }
  }

  function handleFormResetReconcile(): void {
    syncElement(true, true);
    checkLength();
  }

  const publicApi: OtpInputPublicApi = {
    getValue: () => currentValue.value,
    setValue: (value: string, changeOptions?: OtpInputChangeOptions) =>
      write(value, changeOptions?.reason ?? "imperative", changeOptions?.event),
    clear: (changeOptions?: OtpInputChangeOptions) =>
      write("", changeOptions?.reason ?? "imperative", changeOptions?.event),
    focus: () => options.control.value?.focus(),
  };

  watch(
    () => options.controller(),
    (controller, _prev, onCleanup) => {
      if (controller === undefined) return;
      onCleanup(attachOtpInputController(controller, publicApi));
    },
    { immediate: true, flush: "sync" },
  );

  watch(
    () => options.modelValue(),
    (next) => {
      if (next === undefined) return;
      resetWatcher?.override();
      syncElement();
    },
    { flush: "sync" },
  );

  watch(
    [pattern, length],
    () => {
      syncElement();
      checkLength();
    },
    { flush: "post" },
  );

  watch(
    () => options.defaultValue(),
    (next) => {
      const el = options.control.value;
      if (el === null || !isControlled()) return;
      const targetDefault = cleanCode(next ?? "", pattern.value, length.value);
      if (el.defaultValue !== targetDefault) {
        withWriting(() => {
          el.defaultValue = targetDefault;
          el.value = currentValue.value;
        });
      }
    },
    { flush: "post" },
  );

  watch(
    disabled,
    (isDisabledNow) => {
      if (isDisabledNow && focused.value) {
        cancelBadgeFrame();
        send({ type: "BLUR" });
      }
    },
    { flush: "sync" },
  );

  if (field !== null) {
    watch(
      [currentValue, tooShort],
      () => {
        field.checkValidity();
      },
      { flush: "post" },
    );
  }

  watch(
    options.control,
    (el, _prev, onCleanup) => {
      if (el === null) {
        fieldsetDisabled.value = false;
        tooShort.value = false;
        pushBadge.value = false;
        cancelBadgeFrame();
        return;
      }

      if (isControlled()) {
        const targetDefault = cleanCode(options.defaultValue() ?? "", pattern.value, length.value);
        withWriting(() => {
          if (el.defaultValue !== targetDefault) el.defaultValue = targetDefault;
          el.value = currentValue.value;
        });
      } else {
        const restored =
          el.value !== el.defaultValue &&
          el.value !== currentValue.value &&
          isValidCode(el.value, pattern.value, length.value);
        if (restored) {
          write(el.value, "restore");
        } else {
          syncElement(true);
        }
      }

      hideNativeHighlights(el.getRootNode());
      field?.register(el);

      if (isFocused(el)) {
        const initialSelection = focusSelection(el.value.length, length.value);
        send({ type: "FOCUS", selection: initialSelection });
        select(el, initialSelection);
      }

      const doc = el.ownerDocument;
      const onSelectionChange = () => syncSelection(el);
      el.addEventListener("selectionchange", onSelectionChange);
      doc.addEventListener("selectionchange", onSelectionChange);

      const stopFieldsets = watchFieldsetDisabled(el, (nextDisabled) => {
        fieldsetDisabled.value = nextDisabled;
      });
      resetWatcher = watchFormReset(el, () => el.form, handleFormReset, handleFormResetReconcile);

      onCleanup(() => {
        cancelBadgeFrame();
        el.removeEventListener("selectionchange", onSelectionChange);
        doc.removeEventListener("selectionchange", onSelectionChange);
        field?.register(null);
        stopFieldsets();
        resetWatcher?.stop();
        resetWatcher = undefined;
      });
    },
    { flush: "sync" },
  );

  const splitAttrs = computed(() => {
    const inputOnly: Record<string, unknown> = {};
    const rootOnly: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(options.attrs)) {
      if (INPUT_FORWARDED_ATTRS.has(key)) inputOnly[key] = value;
      else rootOnly[key] = value;
    }
    return { inputOnly, rootOnly };
  });

  const stateAttrs = computed<OtpInputStateAttrs>(() => ({
    "data-state": dataState.value,
    "data-focused": focused.value ? "" : undefined,
    "data-filled": filled.value ? "" : undefined,
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
    "data-required": required.value ? "" : undefined,
    "data-invalid": field?.invalid() ? "" : undefined,
    "data-valid": field?.valid() ? "" : undefined,
  }));

  const rootBindings = computed<Record<string, unknown>>(() =>
    mergeProps(
      {
        ...stateAttrs.value,
        style: {
          position: "relative",
          "--joki-otp-length": String(length.value),
        },
      },
      splitAttrs.value.rootOnly,
    ),
  );

  const defaultAttr = computed(() => {
    if (initialControlled !== undefined) {
      return initialCleanValue !== "" ? initialCleanValue : undefined;
    }
    const initial = options.defaultValue();
    return initial !== undefined ? cleanCode(initial, pattern.value, length.value) : undefined;
  });

  const inputStyle = computed<Record<string, string | undefined>>(() => ({
    position: "absolute",
    inset: "0",
    width: pushBadge.value ? "calc(100% + var(--joki-otp-badge-space, 40px))" : "100%",
    height: "100%",
    "clip-path": pushBadge.value
      ? "inset(0 var(--joki-otp-badge-space, 40px) 0 0)"
      : undefined,
    margin: "0",
    padding: "0",
    border: "0",
    outline: "none",
    "box-shadow": "none",
    appearance: "none",
    background: "transparent",
    color: "transparent",
    "-webkit-text-fill-color": "transparent",
    "caret-color": "transparent",
    "font-size": "16px",
    "font-family": "monospace",
    "letter-spacing": "-0.5em",
    "text-align": textAlign.value,
  }));

  const inputBindings = computed<Record<string, unknown>>(() => {
    const forwarded = splitAttrs.value.inputOnly;
    const rawId = asNonEmptyString(forwarded.id);
    const rawAriaLabel = asNonEmptyString(forwarded["aria-label"]);
    const rawAriaLabelledBy = asNonEmptyString(forwarded["aria-labelledby"]);
    const rawAriaDescribedBy = asNonEmptyString(forwarded["aria-describedby"]);
    const rawAriaInvalid = forwarded["aria-invalid"];

    const fieldAttrs = field?.attrs({
      id: rawId,
      name: options.name(),
      disabled: options.disabled() ? true : undefined,
      ariaLabel: rawAriaLabel,
      ariaLabelledBy: rawAriaLabelledBy,
      ariaDescribedBy: rawAriaDescribedBy,
    });

    return {
      type: "text",
      "data-joki-otp-control": "",
      "^value": defaultAttr.value,
      maxlength: String(length.value),
      minlength: String(length.value),
      pattern: patternAttribute(pattern.value, length.value, tooShort.value),
      inputmode: options.inputMode() ?? inputModeFor(pattern.value),
      autocomplete: autoComplete.value,
      autocorrect: "off",
      autocapitalize: "off",
      spellcheck: "false",
      id: fieldAttrs ? fieldAttrs.id : rawId,
      name: fieldAttrs ? fieldAttrs.name : options.name(),
      form: options.form(),
      autofocus: forwarded.autofocus,
      disabled: options.disabled() || (fieldAttrs?.disabled ?? false) ? true : undefined,
      readonly: readonly.value ? true : undefined,
      required: options.required() ? true : undefined,
      "aria-label": rawAriaLabel,
      "aria-labelledby": fieldAttrs ? fieldAttrs["aria-labelledby"] : rawAriaLabelledBy,
      "aria-describedby": fieldAttrs ? fieldAttrs["aria-describedby"] : rawAriaDescribedBy,
      "aria-invalid": rawAriaInvalid ?? fieldAttrs?.["aria-invalid"],
      ...stateAttrs.value,
      style: inputStyle.value,
      onBeforeinput: handleBeforeInput,
      onPaste: handlePaste,
      onInput: handleInput,
      onCompositionstart: handleCompositionStart,
      onCompositionend: handleCompositionEnd,
      onFocus: handleFocus,
      onBlur: handleBlur,
      onKeydown: handleKeyDown,
      onPointerdown: handlePointerDown,
      onMousedown: handleMouseDown,
      onClick: handleClick,
      onSelect: handleSelect,
    };
  });

  const family: OtpInputFamily = {
    state: () => state.value,
    stateAttrs: () => stateAttrs.value,
    slotState: (index: number) => {
      const data = slots.value[index] ?? { char: null, active: false, hasFakeCaret: false };
      const filledSlot = data.char !== null;
      const mask = resolvedMaskChar.value;
      return {
        ...data,
        displayChar: filledSlot ? (mask ?? data.char) : null,
        index,
        filled: filledSlot,
        masked: filledSlot && mask !== null,
        focused: focused.value,
        disabled: disabled.value,
        readonly: readonly.value,
      };
    },
    disabled: () => disabled.value,
    registerSlot: (element: HTMLElement, getIndex: () => number) => {
      registeredSlots.set(element, getIndex);
      return () => {
        if (registeredSlots.get(element) === getIndex) {
          registeredSlots.delete(element);
        }
      };
    },
  };

  return {
    family,
    state,
    rootBindings,
    inputBindings,
    ...publicApi,
  };
}

// Password input composable for JokiPasswordInput, JokiPasswordInputControl, and
// JokiPasswordInputToggle: visibility toggle with caret/selection and focus preservation,
// Caps Lock detection, submit/reset/pagehide masking, click-container-to-focus, and JokiField wiring.
//
// Designed from Vercel's ui-sdk password-input primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/password-input/password-input.ts, commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor and XState v6.

import { useSelector } from "@xstate/vue";
import {
  computed,
  mergeProps,
  nextTick,
  onScopeDispose,
  shallowRef,
  useId,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import { createActor } from "xstate";
import { useFieldControl } from "../field/field-context.js";
import {
  createValueChangeDetails,
  textFieldClearTargets,
  writeTextValue,
  type InputModelModifiers,
  type InputValueChangeDetails,
  type InputValueChangeReason,
} from "../input/input-context.js";
import { inputCompositionMachine } from "../input/input-machine.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import {
  watchControlValue,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import {
  attachPasswordInputController,
  type PasswordInputAutoComplete,
  type PasswordInputChangeOptions,
  type PasswordInputContext,
  type PasswordInputController,
  type PasswordInputDataAttrs,
  type PasswordInputPublicApi,
  type PasswordInputState,
} from "./password-input-context.js";
import {
  createVisibleChangeDetails,
  isPasswordVisible,
  passwordDomType,
  passwordVisibilityMachine,
  type PasswordInputVisibleChangeDetails,
  type PasswordInputVisibleChangeReason,
} from "./password-input-machine.js";

const INTERACTIVE_SELECTOR =
  "button, a[href], input, textarea, select, label, [tabindex], [contenteditable], [role='button']";
const HANDLED_TOGGLE_ATTRS = ["onClick", "onKeydown", "onKeyup"] as const;

type SavedSelection = readonly [number, number, "forward" | "backward" | "none"];

export interface JokiPasswordInputOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly modelValue: () => string | undefined;
  readonly modelModifiers: () => InputModelModifiers | undefined;
  readonly defaultValue: () => string | undefined;
  readonly visible: () => boolean | undefined;
  readonly defaultVisible: () => boolean;
  readonly autoComplete: () => PasswordInputAutoComplete;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly required: () => boolean;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly controller: () => PasswordInputController | undefined;
  readonly onUpdateModelValue: (value: string) => void;
  readonly onValueChange: (value: string, details: InputValueChangeDetails) => void;
  readonly onUpdateVisible: (visible: boolean) => void;
  readonly onVisibleChange: (visible: boolean, details: PasswordInputVisibleChangeDetails) => void;
}

export interface JokiPasswordInputApi extends PasswordInputPublicApi {
  readonly context: PasswordInputContext;
  readonly rootBindings: ComputedRef<Record<string, unknown>>;
  readonly state: ComputedRef<PasswordInputState>;
}

function asNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function applyModelModifiers(value: string, modifiers: InputModelModifiers | undefined): string {
  return modifiers?.trim ? value.trim() : value;
}

function restoreInputValue(el: HTMLInputElement, previous: string, next: string): void {
  const selectionStart = el.selectionStart;
  el.value = previous;
  if (selectionStart !== null && el.ownerDocument.activeElement === el) {
    const caret = Math.max(0, selectionStart - (next.length - previous.length));
    el.setSelectionRange(caret, caret);
  }
}

function watchDisabledAttr(
  el: HTMLInputElement,
  onChange: (disabled: boolean) => void,
): () => void {
  onChange(el.disabled);
  if (typeof MutationObserver === "undefined") return () => {};
  const observer = new MutationObserver(() => onChange(el.disabled));
  observer.observe(el, { attributeFilter: ["disabled"] });
  return () => observer.disconnect();
}

export function useJokiPasswordInput(options: JokiPasswordInputOptions): JokiPasswordInputApi {
  const uid = useId();
  const field = useFieldControl();
  const initialControlled = options.modelValue();
  const initialVisible = options.visible() ?? options.defaultVisible();

  const controlElement = shallowRef<HTMLInputElement | null>(null);
  const explicitControlId = shallowRef<string | undefined>(undefined);
  const localValue = shallowRef(initialControlled ?? options.defaultValue() ?? "");
  const capsLock = shallowRef(false);
  const fieldsetDisabled = shallowRef(false);
  const controlDisabled = shallowRef(false);

  const visibilityActor = createActor(passwordVisibilityMachine, {
    input: { initialVisible },
  });
  visibilityActor.start();

  const composition = createActor(inputCompositionMachine);
  composition.start();

  const visible = useSelector(visibilityActor, isPasswordVisible);
  const domType = useSelector(visibilityActor, passwordDomType);

  const isValueControlled = () => options.modelValue() !== undefined;
  const isVisibleControlled = () => options.visible() !== undefined;
  const isComposingState = () => composition.getSnapshot().matches("composing");

  const currentValue = computed(() => options.modelValue() ?? localValue.value);
  const filled = computed(
    () =>
      currentValue.value !== "" ||
      (Boolean(options.modelModifiers()?.trim) && localValue.value !== ""),
  );
  const disabled = computed(
    () =>
      options.disabled() ||
      (field?.disabled() ?? false) ||
      fieldsetDisabled.value ||
      controlDisabled.value,
  );
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required() || (field?.required() ?? false));
  const resolvedControlId = computed(
    () => explicitControlId.value ?? field?.id ?? `joki-password-input-${uid}-control`,
  );

  const state = computed<PasswordInputState>(() => ({
    visible: visible.value,
    capsLock: capsLock.value,
    filled: filled.value,
    disabled: disabled.value,
    readonly: readonly.value,
    required: required.value,
  }));

  const dataAttrs = computed<PasswordInputDataAttrs>(() => ({
    "data-state": visible.value ? "visible" : "hidden",
    "data-capslock": capsLock.value ? "" : undefined,
    "data-filled": filled.value ? "" : undefined,
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
    "data-required": required.value ? "" : undefined,
  }));

  let writing = false;
  let selectionFrame: number | undefined;
  let savedSelection: SavedSelection | undefined;
  let valueResetWatcher: FormResetWatcher | undefined;
  let visibilityResetWatcher: FormResetWatcher | undefined;

  function withWriting(fn: () => void): void {
    writing = true;
    try {
      fn();
    } finally {
      writing = false;
    }
  }

  function cancelSelectionFrame(): void {
    if (selectionFrame !== undefined) {
      cancelAnimationFrame(selectionFrame);
      selectionFrame = undefined;
    }
  }

  // Chromium and WebKit reset the caret to the start after a mouse press switches input type, so
  // restore the selection synchronously and once more on the next animation frame.
  function applyInputType(el: HTMLInputElement, nextType: "password" | "text"): void {
    cancelSelectionFrame();
    const focused = el.ownerDocument.activeElement === el;
    const {
      selectionStart: start,
      selectionEnd: end,
      selectionDirection: direction,
      value,
    } = el;
    if (el.type !== nextType) {
      el.type = nextType;
    }
    if (!focused || start === null || end === null) return;
    const restore = () => {
      if (el.ownerDocument.activeElement === el && el.value === value && el.type === nextType) {
        el.setSelectionRange(start, end, direction ?? undefined);
      }
    };
    restore();
    if (typeof requestAnimationFrame === "function") {
      selectionFrame = requestAnimationFrame(() => {
        selectionFrame = undefined;
        restore();
      });
    }
  }

  watch(
    domType,
    (nextType) => {
      const el = controlElement.value;
      if (el !== null) applyInputType(el, nextType);
    },
    { flush: "sync" },
  );

  function emitValueChange(
    value: string,
    reason: InputValueChangeReason,
    event?: Event,
  ): boolean {
    const details = createValueChangeDetails(reason, event);
    options.onValueChange(value, details);
    if (details.canceled) return false;
    options.onUpdateModelValue(applyModelModifiers(value, options.modelModifiers()));
    return true;
  }

  function emitVisibleChange(
    next: boolean,
    reason: PasswordInputVisibleChangeReason,
    event?: Event,
  ): boolean {
    const details = createVisibleChangeDetails(reason, event);
    options.onVisibleChange(next, details);
    if (details.canceled) return false;
    options.onUpdateVisible(next);
    return true;
  }

  function setVisible(
    next: boolean,
    changeOptions: PasswordInputChangeOptions<PasswordInputVisibleChangeReason> = {},
  ): boolean {
    const reason = changeOptions.reason ?? "imperative";
    if (next === visible.value) return false;
    if (!emitVisibleChange(next, reason, changeOptions.event)) return false;
    visibilityResetWatcher?.invalidate();
    if (!isVisibleControlled()) {
      visibilityActor.send({ type: next ? "SHOW" : "HIDE" });
    }
    return true;
  }

  function toggleVisible(
    changeOptions: PasswordInputChangeOptions<PasswordInputVisibleChangeReason> = {},
  ): boolean {
    return setVisible(!visible.value, changeOptions);
  }

  // Mask synchronously before the browser reads a submitted form or snapshots bfcache.
  function hideForBrowserEvent(reason: PasswordInputVisibleChangeReason, event?: Event): void {
    const el = controlElement.value;
    if (!visible.value || el === null) return;
    applyInputType(el, "password");
    const accepted = emitVisibleChange(false, reason, event);
    if (accepted && !isVisibleControlled()) {
      visibilityActor.send({ type: "HIDE" });
      return;
    }
    visibilityActor.send({ type: "MASK_TEMPORARILY" });
  }

  function scheduleControlledValueSync(el: HTMLInputElement, attempted: string): void {
    void nextTick(() => {
      if (isComposingState()) return;
      const controlled = options.modelValue();
      if (controlled === undefined) return;
      if (controlled === applyModelModifiers(attempted, options.modelModifiers())) return;
      if (el.value !== controlled) {
        withWriting(() => restoreInputValue(el, controlled, attempted));
        localValue.value = controlled;
      }
    });
  }

  function writeValue(
    value: string,
    reason: InputValueChangeReason,
    event?: Event,
  ): boolean {
    const el = controlElement.value;
    const domMatches = el === null || el.value === value;
    if (value === currentValue.value && domMatches) return false;
    if (!emitValueChange(value, reason, event)) return false;
    valueResetWatcher?.invalidate();
    localValue.value = value;
    if (el !== null && el.value !== value) {
      withWriting(() => writeTextValue(el, value, { asUser: true }));
    }
    if (isValueControlled() && el !== null) {
      scheduleControlledValueSync(el, value);
    }
    return true;
  }

  function preservesTrimmed(el: HTMLInputElement, controlled: string): boolean {
    return (
      Boolean(options.modelModifiers()?.trim) &&
      el.ownerDocument.activeElement === el &&
      el.value.trim() === controlled
    );
  }

  function handleCompositionStart(): void {
    if (isComposingState()) return;
    const el = controlElement.value;
    composition.send({ type: "START", value: el?.value ?? currentValue.value });
  }

  function handleInput(event: Event): void {
    if (writing) return;
    const el = controlElement.value;
    if (el === null) return;
    const composing = event instanceof InputEvent && event.isComposing;
    if (composing && !isComposingState()) {
      composition.send({ type: "START", value: currentValue.value });
    }
    const previous = currentValue.value;
    const next = el.value;
    if (next === previous && localValue.value === next) return;
    valueResetWatcher?.invalidate();
    if (emitValueChange(next, "input-change", event)) {
      localValue.value = next;
      if (composing || isComposingState()) {
        composition.send({ type: "ACCEPTED_INPUT", value: next });
      } else if (isValueControlled()) {
        scheduleControlledValueSync(el, next);
      }
      return;
    }
    if (composing || isComposingState()) return;
    withWriting(() => restoreInputValue(el, previous, next));
  }

  function handleCompositionEnd(event: Event): void {
    const { composedValue } = composition.getSnapshot().context;
    composition.send({ type: "END" });
    const el = controlElement.value;
    if (el === null) return;
    const next = el.value;
    if (composedValue !== null && next === composedValue) {
      if (isValueControlled()) {
        const controlled = options.modelValue()!;
        if (!preservesTrimmed(el, controlled) && el.value !== controlled) {
          withWriting(() => writeTextValue(el, controlled));
          localValue.value = controlled;
        }
      }
      return;
    }
    const previous = currentValue.value;
    if (next === previous && localValue.value === next) return;
    valueResetWatcher?.invalidate();
    if (emitValueChange(next, "input-change", event)) {
      localValue.value = next;
      if (isValueControlled()) scheduleControlledValueSync(el, next);
      return;
    }
    withWriting(() => restoreInputValue(el, previous, next));
  }

  function handleValueReset(): void {
    const el = controlElement.value;
    if (el === null) return;
    const target = options.defaultValue() ?? el.value;
    if (target === currentValue.value && el.value === target) {
      localValue.value = target;
      return;
    }
    if (!emitValueChange(target, "reset")) {
      withWriting(() => writeTextValue(el, currentValue.value));
      return;
    }
    localValue.value = target;
    if (el.value !== target) withWriting(() => writeTextValue(el, target));
    if (isValueControlled()) scheduleControlledValueSync(el, target);
  }

  function handleValueResetReconcile(): void {
    const el = controlElement.value;
    const controlled = options.modelValue();
    if (el !== null && controlled !== undefined && el.value !== controlled) {
      withWriting(() => writeTextValue(el, controlled));
      localValue.value = controlled;
    }
  }

  function handleCapsLock(event: KeyboardEvent | MouseEvent): void {
    capsLock.value = Boolean(event.getModifierState?.("CapsLock"));
  }

  function handleControlFocusout(event: FocusEvent): void {
    capsLock.value = false;
    const target = event.target instanceof HTMLInputElement ? event.target : controlElement.value;
    if (target !== null && target.selectionStart !== null && target.selectionEnd !== null) {
      savedSelection = [
        target.selectionStart,
        target.selectionEnd,
        target.selectionDirection ?? "none",
      ];
    }
  }

  function handleTogglePress(event: MouseEvent): void {
    if (disabled.value) return;
    setVisible(!visible.value, { reason: "toggle-press", event });
    const el = controlElement.value;
    const pointer = event.detail > 0;
    if (!pointer || el === null || el.ownerDocument.activeElement === el) return;
    el.focus({ preventScroll: true });
    if (savedSelection !== undefined) {
      const len = el.value.length;
      const start = Math.min(savedSelection[0], len);
      const end = Math.min(savedSelection[1], len);
      el.setSelectionRange(start, end, savedSelection[2]);
    }
  }

  function handleRootClick(event: MouseEvent): void {
    if (event.defaultPrevented || disabled.value) return;
    const container = options.root.value;
    const el = controlElement.value;
    if (container === null || el === null) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const interactive = target.closest(INTERACTIVE_SELECTOR);
    if (interactive !== null && interactive !== container && container.contains(interactive)) return;
    el.focus();
  }

  watch(
    () => options.defaultValue(),
    (next) => {
      const el = controlElement.value;
      if (el === null) return;
      if (isValueControlled()) {
        const controlled = options.modelValue();
        const targetDefault = next ?? "";
        if (el.defaultValue !== targetDefault) {
          withWriting(() => {
            el.defaultValue = targetDefault;
            if (controlled !== undefined) el.value = controlled;
          });
        }
      } else if (el.value !== localValue.value) {
        localValue.value = el.value;
      }
    },
    { flush: "post" },
  );

  watch(
    () => options.modelValue(),
    (next) => {
      if (next === undefined) return;
      valueResetWatcher?.override();
      if (isComposingState()) return;
      const el = controlElement.value;
      if (el === null) return;
      if (el.value !== next) {
        if (preservesTrimmed(el, next)) return;
        withWriting(() => writeTextValue(el, next));
      }
      localValue.value = next;
    },
    { flush: "sync" },
  );

  watch(
    () => options.visible(),
    (next) => {
      if (next === undefined) return;
      visibilityResetWatcher?.override();
      visibilityActor.send({ type: next ? "SHOW" : "HIDE" });
    },
    { flush: "sync" },
  );

  if (field !== null) {
    watch(
      currentValue,
      () => {
        field.checkValidity();
      },
      { flush: "post" },
    );
  }

  watch(
    controlElement,
    (el, _prev, onCleanup) => {
      if (el === null) {
        fieldsetDisabled.value = false;
        controlDisabled.value = false;
        capsLock.value = false;
        return;
      }

      if (isValueControlled()) {
        const controlled = options.modelValue()!;
        const targetDefault = options.defaultValue() ?? "";
        const typedBeforeHydration = el.value !== el.defaultValue && el.value !== controlled;
        if (typedBeforeHydration) {
          const adopted = el.value;
          withWriting(() => {
            if (el.defaultValue !== targetDefault) el.defaultValue = targetDefault;
            el.value = adopted;
          });
          if (emitValueChange(adopted, "input-change")) {
            localValue.value = adopted;
            scheduleControlledValueSync(el, adopted);
          } else {
            withWriting(() => {
              el.value = controlled;
            });
            localValue.value = controlled;
          }
        } else {
          withWriting(() => {
            if (el.defaultValue !== targetDefault) el.defaultValue = targetDefault;
            el.value = controlled;
          });
          localValue.value = controlled;
        }
      } else {
        if (el.value === "" && el.defaultValue === "" && localValue.value !== "") {
          withWriting(() => writeTextValue(el, localValue.value));
        }
        localValue.value = el.value;
      }

      if (el.type !== domType.value) {
        applyInputType(el, domType.value);
      }

      textFieldClearTargets.set(el, (event) => writeValue("", "clear-press", event));
      field?.register(el);

      const stopValueWatch = watchControlValue(el, () => {
        if (!writing && !isValueControlled()) {
          localValue.value = el.value;
        }
      });
      const stopFieldsets = watchFieldsetDisabled(el, (nextDisabled) => {
        fieldsetDisabled.value = nextDisabled;
      });
      const stopDisabledAttr = watchDisabledAttr(el, (nextDisabled) => {
        controlDisabled.value = nextDisabled;
      });

      valueResetWatcher = watchFormReset(
        el,
        () => el.form,
        handleValueReset,
        handleValueResetReconcile,
      );
      visibilityResetWatcher = watchFormReset(el, () => el.form, () =>
        hideForBrowserEvent("reset"),
      );

      const doc = el.ownerDocument;
      const view = doc.defaultView;
      const onSubmit = (event: Event) => {
        if (event.target === el.form) {
          hideForBrowserEvent("form-submit", event);
        }
      };
      const onPageHide = (event: PageTransitionEvent) => {
        hideForBrowserEvent("page-hide", event);
      };
      doc.addEventListener("submit", onSubmit, true);
      view?.addEventListener("pagehide", onPageHide);

      onCleanup(() => {
        cancelSelectionFrame();
        textFieldClearTargets.delete(el);
        field?.register(null);
        stopValueWatch();
        stopFieldsets();
        stopDisabledAttr();
        valueResetWatcher?.stop();
        valueResetWatcher = undefined;
        visibilityResetWatcher?.stop();
        visibilityResetWatcher = undefined;
        doc.removeEventListener("submit", onSubmit, true);
        view?.removeEventListener("pagehide", onPageHide);
      });
    },
    { flush: "post" },
  );

  const publicApi: PasswordInputPublicApi = {
    getValue: () => currentValue.value,
    setValue: (value, changeOptions) =>
      writeValue(value, changeOptions?.reason ?? "imperative", changeOptions?.event),
    clear: (changeOptions) =>
      writeValue("", changeOptions?.reason ?? "imperative", changeOptions?.event),
    isVisible: () => visible.value,
    setVisible,
    toggleVisible,
    focus: () => controlElement.value?.focus(),
  };

  watch(
    () => options.controller(),
    (controller, _prev, onCleanup) => {
      if (controller === undefined) return;
      onCleanup(attachPasswordInputController(controller, publicApi));
    },
    { immediate: true, flush: "sync" },
  );

  onScopeDispose(() => {
    cancelSelectionFrame();
    visibilityActor.stop();
    composition.stop();
  });

  const defaultAttr = computed(() => {
    if (initialControlled !== undefined) {
      return initialControlled !== "" ? initialControlled : undefined;
    }
    return options.defaultValue();
  });

  function controlAttrs(
    callSiteAttrs: Record<string, unknown>,
    explicitId?: string,
  ): Record<string, unknown> {
    const {
      "aria-describedby": rawDescribedBy,
      "aria-labelledby": rawLabelledBy,
      "aria-invalid": rawInvalid,
      ...restAttrs
    } = callSiteAttrs;

    const fieldAttrs = field?.attrs({
      id: explicitId ?? asNonEmptyString(callSiteAttrs.id),
      name: options.name(),
      disabled: options.disabled() ? true : undefined,
      ariaLabel: asNonEmptyString(restAttrs["aria-label"]),
      ariaLabelledBy: asNonEmptyString(rawLabelledBy),
      ariaDescribedBy: asNonEmptyString(rawDescribedBy),
    });

    const ownBindings: Record<string, unknown> = {
      type: domType.value,
      id: resolvedControlId.value,
      name: fieldAttrs ? fieldAttrs.name : options.name(),
      form: options.form(),
      autocomplete: options.autoComplete(),
      autocapitalize: "off",
      autocorrect: "off",
      spellcheck: "false",
      disabled: options.disabled() || (fieldAttrs?.disabled ?? false) ? true : undefined,
      readonly: readonly.value ? true : undefined,
      required: options.required() ? true : undefined,
      "aria-labelledby": fieldAttrs ? fieldAttrs["aria-labelledby"] : rawLabelledBy,
      "aria-describedby": fieldAttrs ? fieldAttrs["aria-describedby"] : rawDescribedBy,
      "aria-invalid": rawInvalid ?? fieldAttrs?.["aria-invalid"],
      ...dataAttrs.value,
      "data-focused": fieldAttrs?.["data-focused"],
      "data-invalid": fieldAttrs?.["data-invalid"],
      "data-valid": fieldAttrs?.["data-valid"],
      "^value": defaultAttr.value,
      onInput: handleInput,
      onCompositionstart: handleCompositionStart,
      onCompositionend: handleCompositionEnd,
      onKeydown: handleCapsLock,
      onKeyup: handleCapsLock,
      onMousedown: handleCapsLock,
      onFocusout: handleControlFocusout,
    };

    return mergeProps(ownBindings, restAttrs);
  }

  function toggleAttrs(
    asTag: string,
    getToggleElement: () => HTMLElement | null,
    callSiteAttrs: Record<string, unknown>,
  ): Record<string, unknown> {
    const isNativeButton = asTag.toLowerCase() === "button";
    const isDisabled = disabled.value;
    const ownBindings: Record<string, unknown> = {
      type: isNativeButton ? "button" : undefined,
      role: isNativeButton ? undefined : "button",
      disabled: isNativeButton && isDisabled ? true : undefined,
      "aria-disabled": !isNativeButton && isDisabled ? "true" : undefined,
      tabindex: isNativeButton ? undefined : isDisabled ? undefined : 0,
      "aria-pressed": String(visible.value),
      "aria-controls": resolvedControlId.value,
      ...dataAttrs.value,
      onMousedown: (event: MouseEvent) => {
        if (event.button === 0) {
          event.preventDefault();
        }
      },
      onClick: (event: MouseEvent) => {
        if (disabled.value) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        callEventHandler(callSiteAttrs.onClick, event);
        if (event.defaultPrevented) return;
        handleTogglePress(event);
      },
      onKeydown: (event: KeyboardEvent) => {
        if (isInputMethodKeydown(event)) return;
        if (disabled.value) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            return;
          }
          callEventHandler(callSiteAttrs.onKeydown, event);
          return;
        }
        callEventHandler(callSiteAttrs.onKeydown, event);
        if (event.defaultPrevented) return;
        if (!isNativeButton && event.target === event.currentTarget) {
          if (event.key === "Enter") {
            event.preventDefault();
            if (!event.repeat) getToggleElement()?.click();
            return;
          }
          if (event.key === " ") {
            event.preventDefault();
          }
        }
      },
      onKeyup: (event: KeyboardEvent) => {
        if (isInputMethodKeydown(event)) return;
        if (disabled.value) {
          if (event.key === " ") {
            event.preventDefault();
            return;
          }
          callEventHandler(callSiteAttrs.onKeyup, event);
          return;
        }
        callEventHandler(callSiteAttrs.onKeyup, event);
        if (
          !event.defaultPrevented &&
          !isNativeButton &&
          event.target === event.currentTarget &&
          event.key === " "
        ) {
          getToggleElement()?.click();
        }
      },
    };

    return mergeProps(ownBindings, omitAttrs(callSiteAttrs, HANDLED_TOGGLE_ATTRS));
  }

  const rootBindings = computed<Record<string, unknown>>(() => ({
    ...dataAttrs.value,
    onClick: handleRootClick,
  }));

  const context: PasswordInputContext = {
    state: () => state.value,
    dataAttrs: () => dataAttrs.value,
    controlId: () => resolvedControlId.value,
    syncControlId: (id) => {
      explicitControlId.value = id;
    },
    registerControl: (el) => {
      controlElement.value = el;
    },
    controlAttrs,
    toggleAttrs,
  };

  return {
    ...publicApi,
    context,
    rootBindings,
    state,
  };
}

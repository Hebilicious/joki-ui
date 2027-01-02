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
  onScopeDispose,
  shallowRef,
  useId,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import { createActor } from "xstate";
import { useFieldControl } from "../field/field-context.js";
import type { InputModelModifiers, InputValueChangeDetails } from "../input/input-context.js";
import { useJokiInput } from "../input/use-joki-input.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import {
  attachPasswordInputController,
  type PasswordInputAutoComplete,
  type PasswordInputContext,
  type PasswordInputController,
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
  readonly controller?: (() => PasswordInputController | undefined) | undefined;
  readonly onUpdateModelValue: (value: string) => void;
  readonly onValueChange: (value: string, details: InputValueChangeDetails) => void;
  readonly onUpdateVisible: (visible: boolean) => void;
  readonly onVisibleChange: (visible: boolean, details: PasswordInputVisibleChangeDetails) => void;
}

export interface JokiPasswordInputApi {
  readonly context: PasswordInputContext;
  readonly rootBindings: ComputedRef<Record<string, unknown>>;
  readonly state: ComputedRef<PasswordInputState>;
  readonly getValue: () => string;
  readonly setValue: (value: string) => boolean;
  readonly clear: () => boolean;
  readonly isVisible: () => boolean;
  readonly setVisible: (visible: boolean) => boolean;
  readonly toggleVisible: () => boolean;
  readonly focus: () => void;
}

export function useJokiPasswordInput(options: JokiPasswordInputOptions): JokiPasswordInputApi {
  const uid = useId();
  const field = useFieldControl();
  const controlElement = shallowRef<HTMLInputElement | null>(null);
  const explicitControlId = shallowRef<string | undefined>(undefined);
  const capsLock = shallowRef(false);

  const visibilityActor = createActor(passwordVisibilityMachine, {
    input: { initialVisible: options.visible() ?? options.defaultVisible() },
  });
  visibilityActor.start();

  const visible = useSelector(visibilityActor, isPasswordVisible);
  const domType = useSelector(visibilityActor, passwordDomType);

  const isVisibleControlled = () => options.visible() !== undefined;
  const resolvedControlId = computed(
    () => explicitControlId.value ?? field?.id ?? `joki-password-input-${uid}-control`,
  );

  const input = useJokiInput({
    element: controlElement,
    modelValue: options.modelValue,
    modelModifiers: options.modelModifiers,
    defaultValue: options.defaultValue,
    disabled: options.disabled,
    readonly: options.readonly,
    required: options.required,
    name: options.name,
    id: () => resolvedControlId.value,
    attrs: {},
    onUpdateModelValue: options.onUpdateModelValue,
    onValueChange: options.onValueChange,
    onFormReset: () => hideForBrowserEvent("reset"),
  });

  const state = computed<PasswordInputState>(() => ({
    visible: visible.value,
    capsLock: capsLock.value,
    filled: input.filled.value,
    disabled: input.disabled.value,
    readonly: input.readonly.value,
    required: input.required.value,
  }));

  const dataAttrs = computed(() => ({
    "data-state": visible.value ? ("visible" as const) : ("hidden" as const),
    "data-caps-lock": capsLock.value ? ("" as const) : undefined,
    "data-filled": input.filled.value ? ("" as const) : undefined,
    "data-disabled": input.disabled.value ? ("" as const) : undefined,
    "data-readonly": input.readonly.value ? ("" as const) : undefined,
    "data-required": input.required.value ? ("" as const) : undefined,
  }));

  let selectionFrame: number | undefined;
  let savedSelection: SavedSelection | undefined;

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

  watch(
    () => options.visible(),
    (next) => {
      if (next === undefined) return;
      visibilityActor.send({ type: next ? "SHOW" : "HIDE" });
    },
    { flush: "sync" },
  );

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

  function commitVisible(
    next: boolean,
    reason: PasswordInputVisibleChangeReason,
    event?: Event,
  ): boolean {
    if (next === visible.value) return false;
    if (!emitVisibleChange(next, reason, event)) return false;
    if (!isVisibleControlled()) {
      visibilityActor.send({ type: next ? "SHOW" : "HIDE" });
    }
    return true;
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
    if (input.disabled.value) return;
    commitVisible(!visible.value, "toggle-press", event);
    const el = controlElement.value;
    if (event.detail <= 0 || el === null || el.ownerDocument.activeElement === el) return;
    el.focus({ preventScroll: true });
    if (savedSelection !== undefined) {
      const len = el.value.length;
      el.setSelectionRange(
        Math.min(savedSelection[0], len),
        Math.min(savedSelection[1], len),
        savedSelection[2],
      );
    }
  }

  function handleRootClick(event: MouseEvent): void {
    if (event.defaultPrevented || input.disabled.value) return;
    const container = options.root.value;
    const el = controlElement.value;
    if (container === null || el === null || !(event.target instanceof Element)) return;
    const interactive = event.target.closest(INTERACTIVE_SELECTOR);
    if (interactive !== null && interactive !== container && container.contains(interactive)) return;
    el.focus();
  }

  watch(
    controlElement,
    (el, _prev, onCleanup) => {
      if (el === null) {
        capsLock.value = false;
        return;
      }
      if (el.type !== domType.value) {
        applyInputType(el, domType.value);
      }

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
        doc.removeEventListener("submit", onSubmit, true);
        view?.removeEventListener("pagehide", onPageHide);
      });
    },
    { flush: "sync" },
  );

  onScopeDispose(() => {
    cancelSelectionFrame();
    visibilityActor.stop();
  });

  function controlAttrs(callSiteAttrs: Record<string, unknown>): Record<string, unknown> {
    return input.bindingsFor(callSiteAttrs, {
      type: domType.value,
      form: options.form(),
      autocomplete: options.autoComplete(),
      autocapitalize: "off",
      autocorrect: "off",
      spellcheck: "false",
      "data-state": visible.value ? "visible" : "hidden",
      "data-caps-lock": capsLock.value ? "" : undefined,
      onKeydown: handleCapsLock,
      onKeyup: handleCapsLock,
      onMousedown: handleCapsLock,
      onFocusout: handleControlFocusout,
    });
  }

  function toggleAttrs(
    asTag: PolymorphicAs,
    callSiteAttrs: Record<string, unknown>,
  ): Record<string, unknown> {
    const isNativeButton = isTag(asTag, "button");
    const isDisabled = input.disabled.value;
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
        if (input.disabled.value) {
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
        if (input.disabled.value) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            return;
          }
          callEventHandler(callSiteAttrs.onKeydown, event);
          return;
        }
        callEventHandler(callSiteAttrs.onKeydown, event);
        if (event.defaultPrevented) return;
        if (
          !isNativeButton &&
          event.target === event.currentTarget &&
          event.currentTarget instanceof HTMLElement
        ) {
          if (event.key === "Enter") {
            event.preventDefault();
            if (!event.repeat) event.currentTarget.click();
            return;
          }
          if (event.key === " ") {
            event.preventDefault();
          }
        }
      },
      onKeyup: (event: KeyboardEvent) => {
        if (isInputMethodKeydown(event)) return;
        if (input.disabled.value) {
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
          event.currentTarget instanceof HTMLElement &&
          event.key === " "
        ) {
          event.currentTarget.click();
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
    syncControlId: (id) => {
      explicitControlId.value = id && id.length > 0 ? id : undefined;
    },
    registerControl: (el) => {
      controlElement.value = el;
    },
    controlAttrs,
    toggleAttrs,
  };

  const publicApi: PasswordInputPublicApi = {
    getValue: input.getValue,
    setValue: input.setValue,
    clear: input.clear,
    isVisible: () => visible.value,
    setVisible: (next) => commitVisible(next, "imperative"),
    toggleVisible: () => commitVisible(!visible.value, "imperative"),
    focus: input.focus,
  };

  if (options.controller !== undefined) {
    watch(
      options.controller,
      (controller, _prev, onCleanup) => {
        if (controller === undefined) return;
        onCleanup(attachPasswordInputController(controller, publicApi));
      },
      { immediate: true, flush: "sync" },
    );
  }

  return {
    context,
    rootBindings,
    state,
    ...publicApi,
  };
}

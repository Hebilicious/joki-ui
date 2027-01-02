// Shared toggle control logic for switch and checkbox families: state management, keyboard handling (Space toggles,
// Enter submits the owning form and never toggles), disabled/fieldset-disabled tracking, label association, and a
// hidden native `<input type="checkbox">` kept in sync for form submission, constraint validation, and form reset.
//
// The design follows ui-sdk's toggle-control and form foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/forms/toggle-control.ts and form.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache License,
// Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type ComputedRef, type ShallowRef } from "vue";
import { createCancelableDetails, type CancelableChangeDetails } from "./controllable.js";
import {
  HIDDEN_INPUT_STYLE,
  dispatchNativeChange,
  isLabelable,
  submitImplicitly,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "./form.js";
import { isInputMethodKeydown } from "./input-method.js";
import { isTag, type PolymorphicAs } from "./polymorphic.js";

export type CheckedState = boolean | "indeterminate";

export type ToggleDataState = "checked" | "unchecked" | "indeterminate";

let labelIdCounter = 0;

function checkedDataState(checked: CheckedState): ToggleDataState {
  if (checked === "indeterminate") return "indeterminate";
  return checked ? "checked" : "unchecked";
}

function ariaCheckedValue(checked: CheckedState): "true" | "false" | "mixed" {
  if (checked === "indeterminate") return "mixed";
  return checked ? "true" : "false";
}

function syncNonLabelableLabels(control: HTMLElement, input: HTMLInputElement): () => void {
  let written: string | undefined;

  const update = () => {
    const current = control.getAttribute("aria-labelledby");
    if (current !== null && current !== written) return;
    if (control.hasAttribute("aria-label")) {
      if (written !== undefined) control.removeAttribute("aria-labelledby");
      written = undefined;
      return;
    }
    const labels = [...(input.labels ?? [])];
    for (const label of labels) {
      if (!label.id) label.id = `joki-label-${++labelIdCounter}`;
    }
    const ids = labels.map((label) => label.id).join(" ");
    if (!ids) {
      if (written !== undefined) control.removeAttribute("aria-labelledby");
      written = undefined;
      return;
    }
    written = ids;
    if (current !== ids) control.setAttribute("aria-labelledby", ids);
  };

  update();
  control.addEventListener("focusin", update);
  return () => control.removeEventListener("focusin", update);
}

function syncInputElement(input: HTMLInputElement | null, checked: CheckedState): void {
  if (input === null) return;
  const isChecked = checked === true;
  const isIndeterminate = checked === "indeterminate";
  if (input.checked !== isChecked) input.checked = isChecked;
  if (input.indeterminate !== isIndeterminate) input.indeterminate = isIndeterminate;
}

export type ToggleCommitResult<T extends CheckedState> =
  | { readonly accepted: true; readonly next: T }
  | { readonly accepted: false };

export interface ToggleControlOptions<T extends CheckedState> {
  readonly role: "switch" | "checkbox";
  readonly modelValue: () => T | undefined;
  readonly defaultChecked: () => T | undefined;
  readonly onBeforeChange?: ((value: T, details: CancelableChangeDetails) => void) | undefined;
  readonly onUpdate: (value: T) => void;
  readonly onToggle?: ((proposed: T) => ToggleCommitResult<T>) | undefined;
  readonly manageReset?: boolean | undefined;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly value: () => string;
  readonly form: () => string | undefined;
  readonly as: () => PolymorphicAs;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>;
}

export interface ToggleControl<T extends CheckedState> {
  readonly checked: ComputedRef<T>;
  readonly state: ComputedRef<ToggleDataState>;
  readonly disabled: ComputedRef<boolean>;
  readonly readonly: ComputedRef<boolean>;
  readonly required: ComputedRef<boolean>;
  readonly dataAttrs: ComputedRef<Record<string, string | undefined>>;
  readonly root: ComputedRef<Record<string, unknown>>;
  readonly input: ComputedRef<Record<string, unknown>>;
  readonly focus: () => void;
  readonly toggle: () => boolean;
  readonly syncInput: () => void;
}

export function useToggleControl<T extends CheckedState>(options: ToggleControlOptions<T>): ToggleControl<T> {
  const initialControlled = options.modelValue();
  const initial = shallowRef<T>((options.defaultChecked() ?? initialControlled ?? false) as T);
  const localChecked = shallowRef<T>((initialControlled ?? options.defaultChecked() ?? false) as T);
  const formDisabled = shallowRef(false);

  watch(
    () => options.defaultChecked(),
    (next) => {
      initial.value = (next ?? initialControlled ?? false) as T;
    },
    { flush: "sync" },
  );

  const checked = computed<T>(() => options.modelValue() ?? localChecked.value);
  const disabled = computed(() => options.disabled() || formDisabled.value);
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required());
  const state = computed<ToggleDataState>(() => checkedDataState(checked.value));

  const dataAttrs = computed<Record<string, string | undefined>>(() => ({
    "data-state": state.value,
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
    "data-required": required.value ? "" : undefined,
  }));

  let resetWatcher: FormResetWatcher | undefined;

  function formOwner(): HTMLFormElement | null {
    return options.input.value?.form ?? options.control.value?.closest("form") ?? null;
  }

  function focus(): void {
    options.control.value?.focus();
  }

  function syncInput(): void {
    syncInputElement(options.input.value, checked.value);
  }

  function toggle(): boolean {
    if (disabled.value || readonly.value) return false;
    resetWatcher?.invalidate();
    const proposed = (checked.value !== true) as T;
    if (options.onBeforeChange !== undefined) {
      const details = createCancelableDetails();
      options.onBeforeChange(proposed, details);
      if (details.canceled) return false;
    }
    let next: T;
    if (options.onToggle !== undefined) {
      const result = options.onToggle(proposed);
      if (!result.accepted) return false;
      next = result.next;
    } else {
      if (options.modelValue() === undefined) localChecked.value = proposed;
      options.onUpdate(proposed);
      next = proposed;
    }
    syncInput();
    dispatchNativeChange(
      () => options.input.value,
      () => checked.value === next,
    );
    return true;
  }

  function reset(): void {
    const target = initial.value;
    if (checked.value !== target) {
      if (options.onBeforeChange !== undefined) {
        const details = createCancelableDetails();
        options.onBeforeChange(target, details);
        if (details.canceled) {
          syncInputElement(options.input.value, checked.value);
          return;
        }
      }
      if (options.modelValue() === undefined) localChecked.value = target;
      options.onUpdate(target);
    }
    syncInputElement(options.input.value, checked.value);
  }

  watch(
    () => options.modelValue(),
    () => {
      resetWatcher?.invalidate();
    },
    { flush: "sync" },
  );

  watch(
    checked,
    (next) => {
      syncInputElement(options.input.value, next);
    },
    { flush: "sync" },
  );

  watch(
    initial,
    (next) => {
      const el = options.input.value;
      if (el !== null) el.defaultChecked = next === true;
    },
    { flush: "sync" },
  );

  let cleanupInput: (() => void) | undefined;

  onMounted(() => {
    const inputEl = options.input.value;
    const controlEl = options.control.value;
    if (inputEl === null) return;

    inputEl.defaultChecked = initial.value === true;
    syncInputElement(inputEl, checked.value);

    if (options.manageReset !== false) {
      resetWatcher = watchFormReset(inputEl, () => inputEl.form, reset);
    }

    const onInputFocus = () => focus();
    inputEl.addEventListener("focus", onInputFocus);

    const onInputClick = (event: MouseEvent) => {
      const targetControl = options.control.value;
      if (targetControl === null || isLabelable(targetControl)) return;
      event.preventDefault();
      focus();
      toggle();
    };
    inputEl.addEventListener("click", onInputClick);

    const stopFieldset = watchFieldsetDisabled(inputEl, (value) => {
      formDisabled.value = value;
    });

    const stopLabels =
      controlEl !== null && !isLabelable(controlEl) ? syncNonLabelableLabels(controlEl, inputEl) : undefined;

    cleanupInput = () => {
      resetWatcher?.stop();
      resetWatcher = undefined;
      inputEl.removeEventListener("focus", onInputFocus);
      inputEl.removeEventListener("click", onInputClick);
      stopFieldset();
      stopLabels?.();
    };
  });

  onBeforeUnmount(() => {
    cleanupInput?.();
    cleanupInput = undefined;
  });

  const root = computed<Record<string, unknown>>(() => {
    const isButtonTag = isTag(options.as(), "button");
    return {
      role: options.role,
      type: isButtonTag ? "button" : undefined,
      "aria-checked": ariaCheckedValue(checked.value),
      "aria-disabled": disabled.value ? "true" : undefined,
      "aria-readonly": readonly.value ? "true" : undefined,
      "aria-required": required.value ? "true" : undefined,
      disabled: isButtonTag && options.disabled() ? "" : undefined,
      tabindex: !isButtonTag && !disabled.value ? 0 : undefined,
      ...dataAttrs.value,
      onClick: (event: MouseEvent) => {
        if (event.defaultPrevented) return;
        event.preventDefault();
        toggle();
      },
      onKeydown: (event: KeyboardEvent) => {
        if (event.defaultPrevented || isInputMethodKeydown(event)) return;
        if (event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat && !disabled.value) submitImplicitly(formOwner());
        } else if (event.key === " " && !(event.currentTarget instanceof HTMLButtonElement)) {
          event.preventDefault();
        }
      },
      onKeyup: (event: KeyboardEvent) => {
        if (event.defaultPrevented || isInputMethodKeydown(event)) return;
        if (event.key === " " && !(event.currentTarget instanceof HTMLButtonElement)) {
          toggle();
        }
      },
    };
  });

  const input = computed<Record<string, unknown>>(() => ({
    type: "checkbox",
    name: options.name(),
    value: options.value(),
    form: options.form(),
    checked: (typeof document === "undefined" ? checked.value === true : initial.value === true) ? "" : undefined,
    required: required.value ? "" : undefined,
    disabled: options.disabled() ? "" : undefined,
    "aria-hidden": "true",
    tabindex: -1,
    style: HIDDEN_INPUT_STYLE,
  }));

  return {
    checked,
    state,
    disabled,
    readonly,
    required,
    dataAttrs,
    root,
    input,
    focus,
    toggle,
    syncInput,
  };
}

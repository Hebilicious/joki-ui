// Shared toggle control logic for switch and checkbox families: state management, keyboard handling (Space toggles,
// Enter submits the owning form and never toggles), disabled/fieldset-disabled tracking, label association, and a
// hidden native `<input type="checkbox">` kept in sync for form submission, constraint validation, and form reset.
//
// The design follows ui-sdk's toggle-control and form foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/forms/toggle-control.ts and form.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache License,
// Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type ComputedRef, type ShallowRef } from "vue";
import { isInputMethodKeydown } from "./input-method.js";

/** Checked, unchecked, or `"indeterminate"` (used by checkboxes representing a mixed group). */
export type CheckedState = boolean | "indeterminate";

/** The `data-state` value rendered on toggle controls and their sub-parts. */
export type ToggleDataState = "checked" | "unchecked" | "indeterminate";

/** Inline style that hides the native `<input type="checkbox">` visually while keeping it participating in forms. */
export const HIDDEN_INPUT_STYLE =
  "position:absolute;inset:0;width:1px;height:1px;margin:0;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;opacity:0;pointer-events:none";

const BLOCKS_IMPLICIT_SUBMISSION = new Set([
  "text",
  "search",
  "url",
  "tel",
  "email",
  "password",
  "date",
  "month",
  "week",
  "time",
  "datetime-local",
  "number",
]);

let labelIdCounter = 0;

export function checkedDataState(checked: CheckedState): ToggleDataState {
  if (checked === "indeterminate") return "indeterminate";
  return checked ? "checked" : "unchecked";
}

export function ariaCheckedValue(checked: CheckedState): "true" | "false" | "mixed" {
  if (checked === "indeterminate") return "mixed";
  return checked ? "true" : "false";
}

function isLabelable(el: Element): boolean {
  return (
    el instanceof HTMLButtonElement ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLMeterElement ||
    el instanceof HTMLOutputElement ||
    el instanceof HTMLProgressElement
  );
}

function defaultSubmitButton(form: HTMLFormElement): HTMLButtonElement | HTMLInputElement | undefined {
  const root = form.getRootNode();
  if (!(root instanceof Document || root instanceof ShadowRoot)) return undefined;
  return [...root.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button, input[type=submit], input[type=image]")].find(
    (el) => el.form === form && (el.type === "submit" || el.type === "image"),
  );
}

/**
 * Triggers native implicit form submission (pressing Enter on a form control): clicks the form's default submit
 * button when one exists and is enabled, or calls `form.requestSubmit()` when at most one single-line text input is
 * present.
 */
export function submitImplicitly(form: HTMLFormElement | null | undefined): void {
  if (!form) return;
  const button = defaultSubmitButton(form);
  if (button) {
    if (!button.disabled) button.click();
    return;
  }
  const blocking = [...form.elements].filter(
    (el) => el instanceof HTMLInputElement && BLOCKS_IMPLICIT_SUBMISSION.has(el.type),
  );
  if (blocking.length <= 1) form.requestSubmit();
}

function isDisabledByFieldset(el: Element): boolean {
  for (let node = el.parentElement; node !== null; node = node.parentElement) {
    if (!(node instanceof HTMLFieldSetElement) || !node.disabled) continue;
    const legend = node.querySelector(":scope > legend");
    if (!legend?.contains(el)) return true;
  }
  return false;
}

function watchFieldsetDisabled(el: Element, onChange: (disabled: boolean) => void): () => void {
  let current: boolean | undefined;
  let observer: MutationObserver | undefined;

  const check = () => {
    let outermostFieldset: HTMLFieldSetElement | null = null;
    for (let node = el.parentElement; node !== null; node = node.parentElement) {
      if (node instanceof HTMLFieldSetElement) outermostFieldset = node;
    }
    const next = isDisabledByFieldset(el);
    if (outermostFieldset !== null && typeof MutationObserver !== "undefined") {
      observer ??= new MutationObserver(check);
      observer.disconnect();
      for (let node = el.parentElement; node !== null; node = node.parentElement) {
        observer.observe(node, { childList: true, attributeFilter: ["disabled"] });
        if (node === outermostFieldset) break;
      }
    } else {
      observer?.disconnect();
    }
    if (next !== current) {
      current = next;
      onChange(next);
    }
  };

  check();
  return () => {
    observer?.disconnect();
  };
}

function labelsOf(el: HTMLElement): HTMLLabelElement[] {
  const labels: HTMLLabelElement[] = [];
  const ancestor = el.closest("label");
  if (ancestor?.control === el) labels.push(ancestor);
  if (el.id) {
    const root = el.getRootNode();
    if (root instanceof Document || root instanceof ShadowRoot) {
      for (const label of root.querySelectorAll<HTMLLabelElement>(`label[for="${CSS.escape(el.id)}"]`)) {
        if (label !== ancestor && label.control === el) labels.push(label);
      }
    }
  }
  return labels.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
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
    const labels = labelsOf(input);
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

function dispatchNativeChange(input: HTMLInputElement | null): void {
  if (input === null) return;
  queueMicrotask(() => {
    if (!input.isConnected) return;
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function syncInputElement(input: HTMLInputElement | null, checked: CheckedState): void {
  if (input === null) return;
  const isChecked = checked === true;
  const isIndeterminate = checked === "indeterminate";
  if (input.checked !== isChecked) input.checked = isChecked;
  if (input.indeterminate !== isIndeterminate) input.indeterminate = isIndeterminate;
}

export interface ToggleControlOptions<T extends CheckedState> {
  readonly role: "switch" | "checkbox";
  readonly modelValue: () => T | undefined;
  readonly defaultChecked: () => T | undefined;
  readonly onUpdate: (value: T) => void;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly value: () => string;
  readonly form: () => string | undefined;
  readonly as: () => string;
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
}

export function useToggleControl<T extends CheckedState>(options: ToggleControlOptions<T>): ToggleControl<T> {
  const initial = shallowRef<T>((options.modelValue() ?? options.defaultChecked() ?? false) as T);
  const localChecked = shallowRef<T>(initial.value);
  const formDisabled = shallowRef(false);

  watch(
    () => options.defaultChecked(),
    (next) => {
      if (next !== undefined) initial.value = next;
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

  function formOwner(): HTMLFormElement | null {
    return options.input.value?.form ?? options.control.value?.closest("form") ?? null;
  }

  function focus(): void {
    options.control.value?.focus();
  }

  function toggle(): boolean {
    if (disabled.value || readonly.value) return false;
    const next = (checked.value !== true) as T;
    localChecked.value = next;
    options.onUpdate(next);
    // Sync synchronously in case `modelValue` is controlled and unchanged, or changed in place.
    syncInputElement(options.input.value, checked.value);
    dispatchNativeChange(options.input.value);
    return true;
  }

  function reset(): void {
    const target = initial.value;
    localChecked.value = target;
    if (checked.value !== target) options.onUpdate(target);
    syncInputElement(options.input.value, checked.value);
  }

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

    const doc = inputEl.ownerDocument;
    const onReset = (event: Event) => {
      if (event.target !== inputEl.form) return;
      // Use a macrotask rather than a microtask: on a native reset button click, the browser flushes microtasks
      // between capture and target listeners, before bubble listeners can call `event.preventDefault()`.
      setTimeout(() => {
        if (!event.defaultPrevented) reset();
      });
    };
    doc.addEventListener("reset", onReset, true);

    const onInputFocus = () => focus();
    inputEl.addEventListener("focus", onInputFocus);

    let stopInvalidWatch: (() => void) | undefined;
    const onInvalid = () => {
      if (stopInvalidWatch !== undefined) return;
      const snapshot = checked.value;
      inputEl.style.inset = "auto";
      stopInvalidWatch = watch(
        checked,
        (next) => {
          if (next !== snapshot || inputEl.validity.valid) {
            stopInvalidWatch?.();
            stopInvalidWatch = undefined;
            inputEl.style.inset = "0";
          }
        },
        { flush: "sync" },
      );
    };
    inputEl.addEventListener("invalid", onInvalid);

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
      doc.removeEventListener("reset", onReset, true);
      inputEl.removeEventListener("focus", onInputFocus);
      inputEl.removeEventListener("invalid", onInvalid);
      inputEl.removeEventListener("click", onInputClick);
      stopInvalidWatch?.();
      stopFieldset();
      stopLabels?.();
    };
  });

  onBeforeUnmount(() => {
    cleanupInput?.();
    cleanupInput = undefined;
  });

  const root = computed<Record<string, unknown>>(() => {
    const isButtonTag = options.as() === "button";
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
    checked: initial.value === true ? "" : undefined,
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
  };
}

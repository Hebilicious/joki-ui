/* Radio group: roving focus like native radios, with hidden native radio inputs for form
   submission, validation and reset.

   The behavior, tab stop rule, implicit form submission and hidden native input bindings follow
   the design of ui-sdk's radio group (https://github.com/vercel-labs/ui,
   packages/core/src/components/radio/radio.ts, radio-api.ts, radio-parts.ts, and
   packages/core/src/foundation/forms/form.ts, commit c4d98a8). ui-sdk is Copyright 2026 Vercel,
   Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, onMounted, onScopeDispose, shallowRef, useId, watch, type ShallowRef } from "vue";
import { createCancelableDetails, type CancelableChangeDetails } from "../shared/controllable.js";
import {
  HIDDEN_INPUT_STYLE,
  dispatchNativeChange,
  isLabelable,
  submitImplicitly,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { createRovingFocus, tabStopIndex } from "../shared/roving-focus.js";

export interface JokiRadioGroupOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly modelValue: () => string | null | undefined;
  readonly defaultValue: () => string | null | undefined;
  readonly onBeforeChange?: ((value: string | null, details: CancelableChangeDetails) => void) | undefined;
  readonly onChange: (value: string | null) => void;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly loop: () => boolean;
}

export interface JokiRadioOptions {
  readonly value: () => string;
  readonly disabled: () => boolean;
  readonly as: () => PolymorphicAs;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>;
}

interface RegisteredRadio {
  readonly value: () => string;
  readonly disabled: () => boolean;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>;
}

function isNativeButton(el: EventTarget | null): el is HTMLButtonElement {
  return typeof HTMLButtonElement !== "undefined" && el instanceof HTMLButtonElement;
}

export function useJokiRadioGroup(options: JokiRadioGroupOptions) {
  const mounted = shallowRef(false);
  const focused = shallowRef<string | undefined>(undefined);
  let disposed = false;
  onScopeDispose(() => {
    disposed = true;
  });

  const initialControlled = options.modelValue();
  const initial = shallowRef<string | null>(
    options.defaultValue() !== undefined ? (options.defaultValue() ?? null) : (initialControlled ?? null),
  );
  const internalValue = shallowRef<string | null>(
    initialControlled !== undefined ? initialControlled : (options.defaultValue() ?? null),
  );
  const formDisabled = shallowRef(false);

  let resetWatcher: FormResetWatcher | undefined;

  watch(options.defaultValue, (next) => {
    initial.value = next !== undefined ? next : (initialControlled ?? null);
  });

  watch(
    options.modelValue,
    (next) => {
      resetWatcher?.invalidate();
      internalValue.value = next ?? null;
    },
    { flush: "sync" },
  );

  const value = computed<string | null>(() => {
    const controlled = options.modelValue();
    return controlled !== undefined ? controlled : internalValue.value;
  });

  const groupDisabled = computed(() => options.disabled() || formDisabled.value);

  const radios = shallowRef<readonly RegisteredRadio[]>([]);
  const hasRadio = (radioValue: string) => radios.value.some((entry) => entry.value() === radioValue);
  const findRadio = (radioValue: string) => radios.value.find((entry) => entry.value() === radioValue);
  const isItemDisabled = (entry: { readonly disabled: () => boolean }) => groupDisabled.value || entry.disabled();
  const hasCheckedRadio = computed(() => {
    const current = value.value;
    if (current === null) return false;
    if (!mounted.value) return true;
    return radios.value.some((entry) => !isItemDisabled(entry) && entry.value() === current);
  });

  const tabStop = computed<string | undefined>(() => {
    if (groupDisabled.value) return undefined;
    const current = value.value;
    if (!mounted.value && focused.value === undefined && current !== null && !hasRadio(current)) {
      return current;
    }
    const candidates = radios.value.map((entry) => ({
      disabled: isItemDisabled(entry),
      preferred: entry.value() === current,
    }));
    const remembered = radios.value.findIndex((entry) => entry.value() === focused.value);
    return radios.value[tabStopIndex(candidates, remembered)]?.value();
  });

  function radioOf(target: EventTarget | null): HTMLElement | undefined {
    const radio = target instanceof Element ? target.closest<HTMLElement>('[role="radio"]') : null;
    const root = options.root.value;
    if (radio === null || root === null) return undefined;
    return radio.closest('[role="radiogroup"]') === root ? radio : undefined;
  }

  function groupItems(): HTMLElement[] {
    const root = options.root.value;
    if (root === null) return [];
    return [...root.querySelectorAll<HTMLElement>('[role="radio"]')].filter(
      (el) => el.closest('[role="radiogroup"]') === root,
    );
  }

  const roving = createRovingFocus({
    items: groupItems,
    orientation: () => "both",
    loop: options.loop,
  });

  function formElement(): HTMLFormElement | null {
    for (const entry of radios.value) {
      const form = entry.input.value?.form;
      if (form) return form;
    }
    return options.root.value?.closest("form") ?? null;
  }

  function syncInputs(): void {
    const current = value.value;
    for (const entry of radios.value) {
      const input = entry.input.value;
      if (input !== null) {
        const shouldBeChecked = current === entry.value();
        if (input.checked !== shouldBeChecked) input.checked = shouldBeChecked;
      }
    }
  }

  function select(next: string): void {
    if (groupDisabled.value || options.readonly()) return;
    const entry = findRadio(next);
    if (entry !== undefined && entry.disabled()) return;
    resetWatcher?.invalidate();
    if (value.value === next) {
      syncInputs();
      return;
    }
    if (options.onBeforeChange !== undefined) {
      const details = createCancelableDetails();
      options.onBeforeChange(next, details);
      if (details.canceled) {
        syncInputs();
        return;
      }
    }
    if (options.modelValue() === undefined) internalValue.value = next;
    options.onChange(next);
    dispatchNativeChange(
      () => findRadio(next)?.input.value,
      () => !disposed && value.value === next,
    );
  }

  function reset(): void {
    const target = initial.value;
    if (value.value !== target) {
      if (options.onBeforeChange !== undefined) {
        const details = createCancelableDetails();
        options.onBeforeChange(target, details);
        if (details.canceled) {
          syncInputs();
          return;
        }
      }
      if (options.modelValue() === undefined) internalValue.value = target;
      options.onChange(target);
    }
    syncInputs();
  }

  function focus(): void {
    if (groupDisabled.value) return;
    const stop = tabStop.value;
    const target = (stop !== undefined ? findRadio(stop)?.control.value : undefined) ?? roving.enabled()[0];
    target?.focus();
  }

  function handleKeydown(event: KeyboardEvent, radioValue: string, control: HTMLElement | null): void {
    if (event.defaultPrevented || isInputMethodKeydown(event)) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    if (event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat && !groupDisabled.value) submitImplicitly(formElement());
      return;
    }

    if (event.key === " ") {
      if (!isNativeButton(control)) event.preventDefault();
      return;
    }

    // Native radios do not move focus on Home or End.
    if (event.key === "Home" || event.key === "End") return;

    const from = control ?? radioOf(event.target);
    if (from === undefined) return;
    if (!roving.keydown(event, from)) return;
    const next = radioOf(document.activeElement);
    const nextValue = next?.dataset.value;
    if (nextValue !== undefined && next !== from && nextValue !== radioValue) {
      select(nextValue);
    }
  }

  onMounted(() => {
    mounted.value = true;
    const root = options.root.value;
    const cleanups: (() => void)[] = [];
    if (root !== null) {
      cleanups.push(
        watchFieldsetDisabled(root, (disabled) => {
          formDisabled.value = disabled;
        }),
      );
      resetWatcher = watchFormReset(root, formElement, reset);
      cleanups.push(() => {
        resetWatcher?.stop();
        resetWatcher = undefined;
      });
    }
    onScopeDispose(() => {
      for (const cleanup of cleanups) cleanup();
    });
  });

  return {
    value: () => value.value,
    initial: () => initial.value,
    disabled: () => groupDisabled.value,
    focus,
    controlOf(radioValue: string): HTMLElement | null {
      return findRadio(radioValue)?.control.value ?? null;
    },
    registerRadio(radio: JokiRadioOptions): void {
      const entry: RegisteredRadio = {
        value: radio.value,
        disabled: radio.disabled,
        control: radio.control,
        input: radio.input,
      };
      radios.value = [...radios.value, entry];
      onScopeDispose(() => {
        radios.value = radios.value.filter((other) => other !== entry);
      });
    },
    get root() {
      const disabled = groupDisabled.value;
      const readonly = options.readonly();
      const required = options.required();
      return {
        role: "radiogroup",
        "aria-disabled": disabled ? "true" : undefined,
        "aria-readonly": readonly ? "true" : undefined,
        "aria-required": required ? "true" : undefined,
        "data-disabled": disabled ? "" : undefined,
        "data-readonly": readonly ? "" : undefined,
        "data-required": required ? "" : undefined,
        onClick: (event: MouseEvent) => {
          if (event.target === options.root.value) focus();
        },
        onFocusout: (event: FocusEvent) => {
          if (radioOf(event.relatedTarget) === undefined) focused.value = undefined;
        },
      };
    },
    radio(radio: JokiRadioOptions) {
      const radioValue = radio.value();
      const checked = value.value === radioValue;
      const disabled = isItemDisabled(radio);
      const readonly = options.readonly();
      const required = options.required();
      const isButton = isTag(radio.as(), "button");
      return {
        role: "radio",
        type: isButton ? "button" : undefined,
        "aria-checked": checked ? "true" : "false",
        "aria-disabled": disabled ? "true" : undefined,
        disabled: isButton && disabled ? true : undefined,
        tabindex: disabled ? undefined : tabStop.value === radioValue ? 0 : -1,
        "data-state": checked ? "checked" : "unchecked",
        "data-disabled": disabled ? "" : undefined,
        "data-readonly": readonly ? "" : undefined,
        "data-required": required ? "" : undefined,
        "data-value": radioValue,
        onMousedown: (event: MouseEvent) => {
          if (disabled) event.preventDefault();
        },
        onFocus: () => {
          if (!disabled) focused.value = radio.value();
        },
        onClick: () => {
          if (!disabled) select(radio.value());
        },
        onKeydown: (event: KeyboardEvent) => handleKeydown(event, radio.value(), radio.control.value),
        onKeyup: (event: KeyboardEvent) => {
          if (event.key === " " && !disabled && !isNativeButton(radio.control.value)) {
            select(radio.value());
          }
        },
      };
    },
    input(radio: JokiRadioOptions) {
      const radioValue = radio.value();
      const disabled = isItemDisabled(radio);
      const isInitial = initial.value === radioValue;
      const isChecked = typeof document === "undefined" ? value.value === radioValue : isInitial;
      const name = options.name();
      const unnamedRequired = name === undefined && options.required();
      const required = options.required() && (name !== undefined || !hasCheckedRadio.value);
      return {
        type: unnamedRequired ? "checkbox" : "radio",
        name,
        value: radioValue,
        form: options.form(),
        checked: isChecked || undefined,
        required: required || undefined,
        disabled: disabled || undefined,
        "aria-hidden": "true" as const,
        tabindex: -1,
        style: HIDDEN_INPUT_STYLE,
        onFocus: () => focus(),
        onClick: (event: MouseEvent) => {
          const control = radio.control.value;
          if (control === null || isLabelable(control)) return;
          event.preventDefault();
          if (disabled) return;
          control.focus();
          select(radio.value());
        },
      };
    },
    indicator(radioValue: () => string, itemDisabled: () => boolean) {
      const checked = value.value === radioValue();
      const disabled = groupDisabled.value || itemDisabled();
      return {
        "data-state": checked ? ("checked" as const) : ("unchecked" as const),
        "data-disabled": disabled ? ("" as const) : undefined,
        "data-readonly": options.readonly() ? ("" as const) : undefined,
        "data-required": options.required() ? ("" as const) : undefined,
      };
    },
  };
}

export type JokiRadioGroup = ReturnType<typeof useJokiRadioGroup>;

export interface JokiRadioItemSetupOptions extends JokiRadioOptions {
  readonly labelPrefix: string;
}

export function useJokiRadioItem(
  group: Pick<JokiRadioGroup, "value" | "initial" | "disabled" | "registerRadio">,
  options: JokiRadioItemSetupOptions,
) {
  const labelFallbackId = `${options.labelPrefix}-${useId()}`;

  onMounted(() => {
    const controlEl = options.control.value;
    const inputEl = options.input.value;
    if (controlEl === null || inputEl === null || isLabelable(controlEl)) return;
    if (controlEl.hasAttribute("aria-label") || controlEl.hasAttribute("aria-labelledby")) return;
    const labels = [...(inputEl.labels ?? [])];
    if (labels.length === 0) return;
    const ids = labels.map((label, index) => {
      if (!label.id) label.id = index === 0 ? labelFallbackId : `${labelFallbackId}-${index}`;
      return label.id;
    });
    controlEl.setAttribute("aria-labelledby", ids.join(" "));
  });

  const item: JokiRadioOptions = {
    value: options.value,
    disabled: options.disabled,
    as: options.as,
    control: options.control,
    input: options.input,
  };
  group.registerRadio(item);

  const isChecked = () => group.value() === options.value();
  const isDisabled = () => group.disabled() || options.disabled();

  watch(
    [options.input, () => group.initial() === options.value()],
    ([el, isInitial]) => {
      if (el !== null) el.defaultChecked = isInitial;
    },
    { immediate: true, flush: "sync" },
  );

  watch(
    [options.input, isChecked],
    ([el, checked]) => {
      if (el !== null && el.checked !== checked) el.checked = checked;
    },
    { immediate: true, flush: "sync" },
  );

  return { item, isChecked, isDisabled };
}

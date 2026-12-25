/* Radio group: roving focus like native radios, with hidden native radio inputs for form
   submission, validation and reset.

   The behavior, tab stop rule, implicit form submission and hidden native input bindings follow
   the design of ui-sdk's radio group (https://github.com/vercel-labs/ui,
   packages/core/src/components/radio/radio.ts, radio-api.ts, radio-parts.ts, and
   packages/core/src/foundation/forms/form.ts, commit c4d98a8). ui-sdk is Copyright 2026 Vercel,
   Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { computed, onMounted, onScopeDispose, shallowRef, watch, type ShallowRef } from "vue";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { createRovingFocus, tabStopIndex } from "../shared/roving-focus.js";
import { radioMachine } from "./radio-machine.js";

export interface JokiRadioGroupOptions {
  /** Base id used to associate required radios when no `name` prop is supplied. */
  readonly id: string;
  /** Root element of the radio group. */
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  /** Bound value when controlled via `v-model`, or `undefined` when uncontrolled. */
  readonly modelValue: () => string | null | undefined;
  /** Initial value when uncontrolled, and the value a form reset restores. */
  readonly defaultValue: () => string | null | undefined;
  /** Reports a value change to the owner. */
  readonly onChange: (value: string | null) => void;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly loop: () => boolean;
}

export interface JokiRadioOptions {
  readonly value: string;
  readonly disabled: () => boolean;
  readonly as: () => string;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>;
}

interface RegisteredRadio {
  readonly value: string;
  readonly disabled: () => boolean;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>;
}

const HIDDEN_INPUT_STYLE =
  "position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;opacity:0;pointer-events:none";

const BLOCKS_IMPLICIT_SUBMIT = new Set([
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

function isNativeButton(el: EventTarget | null): el is HTMLButtonElement {
  return typeof HTMLButtonElement !== "undefined" && el instanceof HTMLButtonElement;
}

export function isLabelable(el: HTMLElement | null): boolean {
  if (el === null) return false;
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

function isDisabledByFieldset(el: Element): boolean {
  for (let node = el.parentElement; node !== null; node = node.parentElement) {
    if (!(node instanceof HTMLFieldSetElement) || !node.disabled) continue;
    const legend = node.querySelector(":scope > legend");
    if (!legend?.contains(el)) return true;
  }
  return false;
}

function watchAncestorFieldsets(el: Element, onChange: (disabled: boolean) => void): () => void {
  let previous: boolean | undefined;
  let observer: MutationObserver | undefined;

  const check = () => {
    let outermost: HTMLFieldSetElement | null = null;
    for (let node = el.parentElement; node !== null; node = node.parentElement) {
      if (node instanceof HTMLFieldSetElement) outermost = node;
    }
    if (outermost !== null && typeof MutationObserver !== "undefined") {
      observer ??= new MutationObserver(check);
      observer.disconnect();
      for (let node = el.parentElement; node !== null; node = node.parentElement) {
        observer.observe(node, { childList: true, attributeFilter: ["disabled"] });
        if (node === outermost) break;
      }
    } else {
      observer?.disconnect();
    }
    const disabled = isDisabledByFieldset(el);
    if (disabled !== previous) {
      previous = disabled;
      onChange(disabled);
    }
  };

  check();
  return () => observer?.disconnect();
}

function submitImplicitly(form: HTMLFormElement | null): void {
  if (form === null) return;
  const root = form.getRootNode();
  const scope = root instanceof Document || root instanceof ShadowRoot ? root : form;
  const submitter = [...scope.querySelectorAll<HTMLElement>("button, input[type=submit], input[type=image]")].find(
    (el): el is HTMLButtonElement | HTMLInputElement =>
      (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) &&
      el.form === form &&
      (el.type === "submit" || el.type === "image"),
  );
  if (submitter !== undefined) {
    if (!submitter.disabled) submitter.click();
    return;
  }
  const blockingCount = [...form.elements].filter(
    (el) => el instanceof HTMLInputElement && BLOCKS_IMPLICIT_SUBMIT.has(el.type),
  ).length;
  if (blockingCount <= 1) form.requestSubmit();
}

function dispatchNativeChange(input: HTMLInputElement | null | undefined): void {
  if (input === null || input === undefined) return;
  queueMicrotask(() => {
    if (!input.isConnected) return;
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

export function useJokiRadioGroup(options: JokiRadioGroupOptions) {
  const actor = useActorRef(radioMachine);
  const focused = useSelector(actor, (snapshot) => snapshot.context.focused);
  const registering = useSelector(actor, (snapshot) => snapshot.matches("registering"));
  let disposed = false;
  onScopeDispose(() => {
    disposed = true;
  });
  const send = (event: Parameters<typeof actor.send>[0]) => {
    if (!disposed) actor.send(event);
  };

  const initial = shallowRef<string | null>(options.modelValue() ?? options.defaultValue() ?? null);
  const internalValue = shallowRef<string | null>(initial.value);
  const formDisabled = shallowRef(false);

  watch(options.defaultValue, (next) => {
    if (next !== undefined) initial.value = next;
  });

  watch(options.modelValue, (next) => {
    internalValue.value = next ?? null;
  });

  const value = computed<string | null>(() => {
    const controlled = options.modelValue();
    return controlled !== undefined ? controlled : internalValue.value;
  });

  const groupDisabled = computed(() => options.disabled() || formDisabled.value);
  const inputName = computed(() => options.name() ?? (options.required() ? options.id : undefined));

  const radios = shallowRef<readonly RegisteredRadio[]>([]);
  const hasRadio = (radioValue: string) => radios.value.some((entry) => entry.value === radioValue);
  const findRadio = (radioValue: string) => radios.value.find((entry) => entry.value === radioValue);
  const isItemDisabled = (entry: { readonly disabled: () => boolean }) => groupDisabled.value || entry.disabled();

  const tabStop = computed<string | undefined>(() => {
    if (groupDisabled.value) return undefined;
    const current = value.value;
    if (focused.value === undefined && current !== null && !hasRadio(current) && registering.value) {
      return current;
    }
    const candidates = radios.value.map((entry) => ({
      disabled: isItemDisabled(entry),
      preferred: entry.value === current,
    }));
    const remembered = radios.value.findIndex((entry) => entry.value === focused.value);
    return radios.value[tabStopIndex(candidates, remembered)]?.value;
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
        const shouldBeChecked = current === entry.value;
        if (input.checked !== shouldBeChecked) input.checked = shouldBeChecked;
      }
    }
  }

  function select(next: string): void {
    if (groupDisabled.value || options.readonly()) return;
    const entry = findRadio(next);
    if (entry !== undefined && entry.disabled()) return;
    if (value.value === next) return;
    if (options.modelValue() === undefined) internalValue.value = next;
    options.onChange(next);
    if (value.value === next) dispatchNativeChange(entry?.input.value);
  }

  function reset(): void {
    const target = initial.value;
    if (options.modelValue() === undefined) internalValue.value = target;
    if (value.value !== target) options.onChange(target);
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
      if (!event.repeat) submitImplicitly(formElement());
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
    send({ type: "MOUNT" });
    const root = options.root.value;
    const cleanups: (() => void)[] = [];
    if (root !== null) {
      cleanups.push(
        watchAncestorFieldsets(root, (disabled) => {
          formDisabled.value = disabled;
        }),
      );
      const doc = root.ownerDocument;
      const onReset = (event: Event) => {
        const form = formElement();
        if (form === null || event.target !== form) return;
        setTimeout(() => {
          if (!event.defaultPrevented) reset();
        });
      };
      doc.addEventListener("reset", onReset, true);
      cleanups.push(() => doc.removeEventListener("reset", onReset, true));
    }
    onScopeDispose(() => {
      for (const cleanup of cleanups) cleanup();
    });
  });

  return {
    value: () => value.value,
    initial: () => initial.value,
    disabled: () => groupDisabled.value,
    readonly: options.readonly,
    required: options.required,
    focus,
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
          if (radioOf(event.relatedTarget) === undefined) send({ type: "LEAVE" });
        },
      };
    },
    radio(radio: JokiRadioOptions) {
      const checked = value.value === radio.value;
      const disabled = isItemDisabled(radio);
      const readonly = options.readonly();
      const required = options.required();
      const isButton = radio.as() === "button";
      return {
        role: "radio",
        type: isButton ? "button" : undefined,
        "aria-checked": checked ? "true" : "false",
        "aria-disabled": disabled ? "true" : undefined,
        disabled: isButton && disabled ? true : undefined,
        tabindex: disabled ? undefined : tabStop.value === radio.value ? 0 : -1,
        "data-state": checked ? "checked" : "unchecked",
        "data-disabled": disabled ? "" : undefined,
        "data-readonly": readonly ? "" : undefined,
        "data-required": required ? "" : undefined,
        "data-value": radio.value,
        onMousedown: (event: MouseEvent) => {
          if (disabled) event.preventDefault();
        },
        onFocus: () => {
          if (!disabled) send({ type: "FOCUS", value: radio.value });
        },
        onClick: () => {
          if (!disabled) select(radio.value);
        },
        onKeydown: (event: KeyboardEvent) => handleKeydown(event, radio.value, radio.control.value),
        onKeyup: (event: KeyboardEvent) => {
          if (event.key === " " && !disabled && !isNativeButton(radio.control.value)) {
            select(radio.value);
          }
        },
      };
    },
    input(radio: JokiRadioOptions) {
      const disabled = isItemDisabled(radio);
      const isInitial = initial.value === radio.value;
      return {
        type: "radio",
        name: inputName.value,
        value: radio.value,
        form: options.form(),
        checked: isInitial || undefined,
        required: options.required() || undefined,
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
          select(radio.value);
        },
      };
    },
    indicator(radioValue: string, itemDisabled: () => boolean) {
      const checked = value.value === radioValue;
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

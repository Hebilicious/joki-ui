/* Checkbox group behavior: ordered checked-value array, parent tri-state reflection and bulk toggle
   that preserves disabled children, document-order child registration for `aria-controls`, and an
   unnamed hidden native checkbox input for group-level `required` validation, fieldset disabled
   tracking, and form reset.

   The design follows ui-sdk's checkbox and checkbox group (https://github.com/vercel-labs/ui,
   packages/core/src/components/checkbox/checkbox.ts and checkbox-group.ts, at commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
   Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
   its own, written for Vue Vapor. */

import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type ComputedRef, type ShallowRef } from "vue";
import { createCancelableDetails, type CancelableChangeDetails } from "../shared/controllable.js";
import {
  HIDDEN_INPUT_STYLE,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "../shared/form.js";
import type { CheckedState, ToggleCommitResult } from "../shared/toggle-control.js";
import type { CheckboxGroupContext, RegisteredCheckbox } from "./checkbox-context.js";

function groupChecked(selected: readonly string[], all: readonly string[]): CheckedState {
  if (all.length === 0) return false;
  let count = 0;
  for (const value of all) {
    if (selected.includes(value)) count += 1;
  }
  if (count === 0) return false;
  return count === all.length ? true : "indeterminate";
}

function inOrder(values: readonly string[], order: readonly string[]): string[] {
  const unique = [...new Set(values)];
  const ordered = order.filter((value) => unique.includes(value));
  const rest = unique.filter((value) => !order.includes(value));
  return [...ordered, ...rest];
}

function sameArray(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function compareDocumentOrder(a: HTMLElement, b: HTMLElement): number {
  if (a === b) return 0;
  const pos = a.compareDocumentPosition(b);
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  return 0;
}

export interface JokiCheckboxGroupOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly groupInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly modelValue: () => readonly string[] | undefined;
  readonly defaultValue: () => readonly string[] | undefined;
  readonly allValues: () => readonly string[] | undefined;
  readonly onBeforeChange?: ((value: string[], details: CancelableChangeDetails) => void) | undefined;
  readonly onUpdate: (value: string[]) => void;
  readonly onValidityChange?: (() => void) | undefined;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
}

export interface JokiCheckboxGroupHandle {
  readonly context: CheckboxGroupContext;
  readonly root: ComputedRef<Record<string, unknown>>;
  readonly input: ComputedRef<Record<string, unknown>>;
  readonly focus: () => void;
}

export function useJokiCheckboxGroup(options: JokiCheckboxGroupOptions): JokiCheckboxGroupHandle {
  const initialControlled = options.modelValue();
  const initial = shallowRef<readonly string[]>([...(options.defaultValue() ?? initialControlled ?? [])]);
  const localValue = shallowRef<readonly string[]>([...(initialControlled ?? options.defaultValue() ?? [])]);
  const entries = shallowRef<readonly RegisteredCheckbox[]>([]);
  const mounted = shallowRef(false);
  const formDisabled = shallowRef(false);
  const resetCount = shallowRef(0);

  let resetWatcher: FormResetWatcher | undefined;

  watch(
    () => options.defaultValue(),
    (next) => {
      initial.value = [...(next ?? initialControlled ?? [])];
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

  const disabled = computed(() => options.disabled() || formDisabled.value);
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required());
  const name = computed(() => options.name());
  const form = computed(() => options.form());

  const orderedChildren = computed<readonly RegisteredCheckbox[]>(() => {
    const isMounted = mounted.value;
    const connected = entries.value.filter(
      (entry): entry is RegisteredCheckbox =>
        entry.control.value !== null && (!isMounted || entry.control.value.isConnected),
    );
    return [...connected].sort((a, b) => compareDocumentOrder(a.control.value!, b.control.value!));
  });

  const childValues = computed<readonly string[]>(() => {
    const source = orderedChildren.value.length > 0 ? orderedChildren.value : entries.value;
    return [...new Set(source.map((entry) => entry.value()))];
  });

  const allValues = computed<readonly string[]>(() => options.allValues() ?? childValues.value);

  const rawValue = computed<readonly string[]>(() => options.modelValue() ?? localValue.value);
  const value = computed<readonly string[]>(() => inOrder(rawValue.value, allValues.value));

  const parentChecked = computed<CheckedState>(() => groupChecked(value.value, allValues.value));
  const initialParentChecked = computed<CheckedState>(() => groupChecked(initial.value, allValues.value));

  const childIds = computed<string | undefined>(() => {
    const ids = orderedChildren.value
      .map((entry) => entry.control.value?.id ?? "")
      .filter((id) => id.length > 0);
    return ids.length > 0 ? ids.join(" ") : undefined;
  });

  const hasSubmittedChecked = computed<boolean>(() => {
    if (disabled.value) return false;
    if (!mounted.value || orderedChildren.value.length === 0) return value.value.length > 0;
    return orderedChildren.value.some((entry) => !entry.disabled() && value.value.includes(entry.value()));
  });

  function isChildDisabled(val: string): boolean {
    if (disabled.value) return true;
    const match = orderedChildren.value.find((entry) => entry.value() === val);
    return match !== undefined ? match.disabled() : false;
  }

  function isChecked(val: string): boolean {
    return value.value.includes(val);
  }

  function commit(nextRaw: readonly string[]): boolean {
    if (disabled.value || readonly.value) return false;
    resetWatcher?.invalidate();
    const next = inOrder(nextRaw, allValues.value);
    if (sameArray(next, value.value)) return false;
    if (options.onBeforeChange !== undefined) {
      const details = createCancelableDetails();
      options.onBeforeChange(next, details);
      if (details.canceled) return false;
    }
    if (options.modelValue() === undefined) localValue.value = next;
    options.onUpdate(next);
    return true;
  }

  function setChild(val: string, nextChecked: boolean): ToggleCommitResult<CheckedState> {
    const current = value.value;
    const nextRaw = nextChecked
      ? [...current.filter((item) => item !== val), val]
      : current.filter((item) => item !== val);
    if (!commit(nextRaw)) return { accepted: false };
    return { accepted: true, next: nextChecked };
  }

  function toggleAll(): ToggleCommitResult<CheckedState> {
    const current = value.value;
    const all = allValues.value;
    const shouldCheck = !all.every((val) => isChildDisabled(val) || current.includes(val));
    const nextRaw = shouldCheck
      ? [...current, ...all.filter((val) => !isChildDisabled(val))]
      : current.filter((val) => isChildDisabled(val));
    const nextOrdered = inOrder(nextRaw, all);
    if (!commit(nextOrdered)) return { accepted: false };
    return { accepted: true, next: groupChecked(nextOrdered, all) };
  }

  function syncGroupInput(): void {
    const inputEl = options.groupInput.value;
    if (inputEl === null) return;
    const shouldBeChecked = hasSubmittedChecked.value;
    if (inputEl.checked !== shouldBeChecked) inputEl.checked = shouldBeChecked;
  }

  function reset(): void {
    const target = inOrder(initial.value, allValues.value);
    if (!sameArray(value.value, target)) {
      if (options.onBeforeChange !== undefined) {
        const details = createCancelableDetails();
        options.onBeforeChange(target, details);
        if (details.canceled) {
          syncGroupInput();
          resetCount.value += 1;
          return;
        }
      }
      if (options.modelValue() === undefined) localValue.value = target;
      options.onUpdate(target);
    }
    syncGroupInput();
    resetCount.value += 1;
  }

  function focus(): void {
    if (disabled.value) return;
    const first = orderedChildren.value.find((entry) => !entry.disabled());
    first?.control.value?.focus();
  }

  function register(entry: RegisteredCheckbox): () => void {
    entries.value = [...entries.value, entry];
    return () => {
      entries.value = entries.value.filter((other) => other !== entry);
    };
  }

  watch(
    hasSubmittedChecked,
    () => {
      syncGroupInput();
      options.onValidityChange?.();
    },
    { flush: "sync" },
  );

  watch(
    initial,
    (next) => {
      const inputEl = options.groupInput.value;
      if (inputEl !== null) inputEl.defaultChecked = next.length > 0;
    },
    { flush: "sync" },
  );

  let cleanupInput: (() => void) | undefined;

  onMounted(() => {
    mounted.value = true;
    const inputEl = options.groupInput.value;
    if (inputEl === null) return;

    inputEl.defaultChecked = initial.value.length > 0;
    syncGroupInput();

    const getForm = () => inputEl.form ?? options.root.value?.closest("form") ?? null;
    resetWatcher = watchFormReset(inputEl, getForm, reset);

    const onInputFocus = () => focus();
    inputEl.addEventListener("focus", onInputFocus);

    const stopFieldset = watchFieldsetDisabled(inputEl, (next) => {
      formDisabled.value = next;
    });

    cleanupInput = () => {
      resetWatcher?.stop();
      resetWatcher = undefined;
      inputEl.removeEventListener("focus", onInputFocus);
      stopFieldset();
    };
  });

  onBeforeUnmount(() => {
    cleanupInput?.();
    cleanupInput = undefined;
  });

  const root = computed<Record<string, unknown>>(() => ({
    role: "group",
    "aria-disabled": disabled.value ? "true" : undefined,
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
    "data-required": required.value ? "" : undefined,
  }));

  const input = computed<Record<string, unknown>>(() => ({
    type: "checkbox",
    form: form.value,
    checked: (typeof document === "undefined" ? value.value.length > 0 : initial.value.length > 0) ? "" : undefined,
    required: required.value ? "" : undefined,
    disabled: options.disabled() ? "" : undefined,
    "aria-hidden": "true",
    tabindex: -1,
    style: HIDDEN_INPUT_STYLE,
  }));

  return {
    context: {
      value,
      initial,
      name,
      form,
      disabled,
      readonly,
      required,
      parentChecked,
      initialParentChecked,
      childIds,
      resetCount,
      isChecked,
      setChild,
      toggleAll,
      register,
    },
    root,
    input,
    focus,
  };
}

// Text input composable for JokiInput: Field wiring, controlled/uncontrolled value sync,
// cancelable valueChange events with IME composition deferral, and native form reset handling.
//
// Designed from Vercel's ui-sdk input & text-field foundation (https://github.com/vercel-labs/ui,
// packages/core/src/components/input/input.ts, packages/core/src/foundation/forms/text-field.ts,
// and packages/vue/src/text-control.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.
import {
  computed,
  inject,
  mergeProps,
  nextTick,
  onScopeDispose,
  shallowRef,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import { createActor } from "xstate";
import { useFieldControl } from "../field/field-context.js";
import { watchControlValue, watchFieldsetDisabled, watchFormReset, type FormResetWatcher } from "../shared/form.js";
import {
  INPUT_GROUP,
  createValueChangeDetails,
  textFieldClearTargets,
  writeTextValue,
  type InputModelModifiers,
  type InputValueChangeDetails,
  type InputValueChangeReason,
} from "./input-context.js";
import { inputCompositionMachine } from "./input-machine.js";

export interface JokiInputOptions {
  readonly element: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly modelValue: () => string | undefined;
  readonly modelModifiers: () => InputModelModifiers | undefined;
  readonly defaultValue: () => string | undefined;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly id: () => string | undefined;
  readonly attrs: Record<string, unknown>;
  readonly onUpdateModelValue: (value: string) => void;
  readonly onValueChange: (value: string, details: InputValueChangeDetails) => void;
  readonly onFormReset?: () => void;
}

export interface JokiInputApi {
  readonly bindings: ComputedRef<Record<string, unknown>>;
  readonly bindingsFor: (
    callSiteAttrs: Record<string, unknown>,
    extraBindings?: Record<string, unknown>,
  ) => Record<string, unknown>;
  readonly filled: ComputedRef<boolean>;
  readonly disabled: ComputedRef<boolean>;
  readonly readonly: ComputedRef<boolean>;
  readonly required: ComputedRef<boolean>;
  readonly getValue: () => string;
  readonly setValue: (value: string) => boolean;
  readonly clear: () => boolean;
  readonly focus: () => void;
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

export function useJokiInput(options: JokiInputOptions): JokiInputApi {
  const field = useFieldControl();
  const group = inject(INPUT_GROUP, null);
  const initialControlled = options.modelValue();
  const localValue = shallowRef(initialControlled ?? options.defaultValue() ?? "");
  const fieldsetDisabled = shallowRef(false);

  const isControlled = () => options.modelValue() !== undefined;
  const currentValue = computed(() => options.modelValue() ?? localValue.value);
  const filled = computed(
    () =>
      currentValue.value !== "" ||
      (Boolean(options.modelModifiers()?.trim) && localValue.value !== ""),
  );
  const disabled = computed(() => options.disabled() || (field?.disabled() ?? false) || fieldsetDisabled.value);
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required() || (field?.required() ?? false));

  let writing = false;
  let resetWatcher: FormResetWatcher | undefined;

  const composition = createActor(inputCompositionMachine);
  composition.start();

  const isComposingState = () => composition.getSnapshot().matches("composing");

  function withWriting(fn: () => void): void {
    writing = true;
    try {
      fn();
    } finally {
      writing = false;
    }
  }

  function emitChange(value: string, reason: InputValueChangeReason, event?: Event): boolean {
    const details = createValueChangeDetails(reason, event);
    options.onValueChange(value, details);
    if (details.canceled) return false;
    options.onUpdateModelValue(applyModelModifiers(value, options.modelModifiers()));
    return true;
  }

  function scheduleControlledSync(el: HTMLInputElement, attempted: string): void {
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

  function write(value: string, reason: InputValueChangeReason, event?: Event): boolean {
    const el = options.element.value;
    if (el?.type === "file" && value !== "") return false;
    const domMatches = el === null || el.value === value;
    if (value === currentValue.value && domMatches) return false;
    if (!emitChange(value, reason, event)) return false;
    resetWatcher?.invalidate();
    localValue.value = value;
    if (el !== null && el.value !== value) {
      withWriting(() => writeTextValue(el, value, { asUser: true }));
    }
    if (isControlled() && el !== null) {
      scheduleControlledSync(el, value);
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
    const el = options.element.value;
    composition.send({ type: "START", value: el?.value ?? currentValue.value });
  }

  function handleInput(event: Event): void {
    if (writing) return;
    const el = options.element.value;
    if (el === null) return;
    const composing = event instanceof InputEvent && event.isComposing;
    if (composing && !isComposingState()) {
      composition.send({ type: "START", value: currentValue.value });
    }
    const previous = currentValue.value;
    const next = el.value;
    if (next === previous && localValue.value === next) return;
    resetWatcher?.invalidate();
    if (emitChange(next, "input-change", event)) {
      localValue.value = next;
      if (composing || isComposingState()) {
        composition.send({ type: "ACCEPTED_INPUT", value: next });
      } else if (isControlled()) {
        scheduleControlledSync(el, next);
      }
      return;
    }
    if (composing || isComposingState()) return;
    withWriting(() => restoreInputValue(el, previous, next));
  }

  function handleCompositionEnd(event: Event): void {
    const { composedValue } = composition.getSnapshot().context;
    composition.send({ type: "END" });
    const el = options.element.value;
    if (el === null) return;
    const next = el.value;
    if (composedValue !== null && next === composedValue) {
      if (isControlled()) {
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
    resetWatcher?.invalidate();
    if (emitChange(next, "input-change", event)) {
      localValue.value = next;
      if (isControlled()) scheduleControlledSync(el, next);
      return;
    }
    withWriting(() => restoreInputValue(el, previous, next));
  }

  function handleReset(): void {
    const el = options.element.value;
    if (el === null) return;
    const target = options.defaultValue() ?? initialControlled ?? "";
    if (target === currentValue.value && el.value === target) {
      localValue.value = target;
      group?.sync();
      return;
    }
    if (!emitChange(target, "reset")) {
      withWriting(() => writeTextValue(el, currentValue.value));
      group?.sync();
      return;
    }
    localValue.value = target;
    if (el.value !== target) withWriting(() => writeTextValue(el, target));
    group?.sync();
    if (isControlled()) scheduleControlledSync(el, target);
  }

  function handleResetReconcile(): void {
    const el = options.element.value;
    const controlled = options.modelValue();
    if (el !== null && controlled !== undefined && el.value !== controlled) {
      withWriting(() => writeTextValue(el, controlled));
      localValue.value = controlled;
    }
    group?.sync();
  }

  watch(
    () => options.defaultValue(),
    (next) => {
      const el = options.element.value;
      if (el === null) return;
      if (isControlled()) {
        const controlled = options.modelValue();
        const targetDefault = next ?? initialControlled ?? "";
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
      resetWatcher?.override();
      if (isComposingState()) return;
      const el = options.element.value;
      if (el === null) return;
      if (el.value !== next) {
        if (preservesTrimmed(el, next)) return;
        withWriting(() => writeTextValue(el, next));
      }
      localValue.value = next;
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
    options.element,
    (el, _prev, onCleanup) => {
      if (el === null) {
        fieldsetDisabled.value = false;
        return;
      }

      if (isControlled()) {
        const controlled = options.modelValue()!;
        const explicitDefault = options.defaultValue();
        const targetDefault = explicitDefault ?? initialControlled ?? "";
        const typedBeforeHydration = el.value !== el.defaultValue && el.value !== controlled;
        if (typedBeforeHydration) {
          const adopted = el.value;
          withWriting(() => {
            if (el.defaultValue !== targetDefault) el.defaultValue = targetDefault;
            el.value = adopted;
          });
          if (emitChange(adopted, "input-change")) {
            localValue.value = adopted;
            scheduleControlledSync(el, adopted);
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

      textFieldClearTargets.set(el, (event) => write("", "clear-press", event));
      field?.register(el);

      const stopValueWatch = watchControlValue(el, () => {
        if (!writing && !isControlled()) {
          localValue.value = el.value;
        }
      });
      const stopFieldsets = watchFieldsetDisabled(el, (nextDisabled) => {
        fieldsetDisabled.value = nextDisabled;
      });
      resetWatcher = watchFormReset(
        el,
        () => el.form,
        () => {
          handleReset();
          options.onFormReset?.();
        },
        handleResetReconcile,
      );

      onCleanup(() => {
        textFieldClearTargets.delete(el);
        field?.register(null);
        stopValueWatch();
        stopFieldsets();
        resetWatcher?.stop();
        resetWatcher = undefined;
      });
    },
    { flush: "sync" },
  );

  onScopeDispose(() => {
    composition.stop();
  });

  const defaultAttr = computed(() => {
    if (initialControlled !== undefined) {
      return initialControlled !== "" ? initialControlled : undefined;
    }
    return options.defaultValue();
  });

  function bindingsFor(
    callSiteAttrs: Record<string, unknown>,
    extraBindings?: Record<string, unknown>,
  ): Record<string, unknown> {
    const {
      "aria-describedby": rawDescribedBy,
      "aria-labelledby": rawLabelledBy,
      "aria-invalid": rawInvalid,
      ...restAttrs
    } = callSiteAttrs;

    const fieldAttrs = field?.attrs({
      id: options.id(),
      name: options.name(),
      disabled: options.disabled() ? true : undefined,
      ariaLabel: asNonEmptyString(restAttrs["aria-label"]),
      ariaLabelledBy: asNonEmptyString(rawLabelledBy),
      ariaDescribedBy: asNonEmptyString(rawDescribedBy),
    });

    const ownBindings: Record<string, unknown> = {
      id: fieldAttrs ? fieldAttrs.id : options.id(),
      name: fieldAttrs ? fieldAttrs.name : options.name(),
      disabled: options.disabled() || (fieldAttrs?.disabled ?? false) ? true : undefined,
      readonly: readonly.value ? true : undefined,
      required: options.required() ? true : undefined,
      "aria-labelledby": fieldAttrs ? fieldAttrs["aria-labelledby"] : rawLabelledBy,
      "aria-describedby": fieldAttrs ? fieldAttrs["aria-describedby"] : rawDescribedBy,
      "aria-invalid": rawInvalid ?? fieldAttrs?.["aria-invalid"],
      "data-filled": filled.value ? "" : undefined,
      "data-disabled": disabled.value ? "" : undefined,
      "data-readonly": readonly.value ? "" : undefined,
      "data-required": required.value ? "" : undefined,
      "data-focused": fieldAttrs?.["data-focused"],
      "data-invalid": fieldAttrs?.["data-invalid"],
      "data-valid": fieldAttrs?.["data-valid"],
      "^value": defaultAttr.value,
      onInput: handleInput,
      onCompositionstart: handleCompositionStart,
      onCompositionend: handleCompositionEnd,
    };

    return extraBindings === undefined
      ? mergeProps(ownBindings, restAttrs)
      : mergeProps(ownBindings, extraBindings, restAttrs);
  }

  const bindings = computed<Record<string, unknown>>(() => bindingsFor(options.attrs));

  return {
    bindings,
    bindingsFor,
    filled,
    disabled,
    readonly,
    required,
    getValue: () => currentValue.value,
    setValue: (value: string) => write(value, "imperative"),
    clear: () => write("", "imperative"),
    focus: () => options.element.value?.focus(),
  };
}

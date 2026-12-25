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
  onBeforeUnmount,
  onMounted,
  shallowRef,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import { createActor } from "xstate";
import { useFieldControl } from "../field/field-context.js";
import { watchControlValue } from "../field/field-dom.js";
import { watchFieldsetDisabled } from "../shared/form.js";
import {
  INPUT_GROUP,
  createValueChangeDetails,
  textFieldClearTargets,
  writeTextValue,
  type InputModelModifiers,
  type InputValueChangeDetails,
  type InputValueChangeReason,
} from "./input-context.js";
import { inputMachine } from "./input-machine.js";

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
}

export interface JokiInputApi {
  readonly bindings: ComputedRef<Record<string, unknown>>;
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
  const initialDefault = shallowRef(options.defaultValue() ?? initialControlled ?? "");
  const localValue = shallowRef(initialControlled ?? options.defaultValue() ?? "");
  const fieldsetDisabled = shallowRef(false);

  const isControlled = () => options.modelValue() !== undefined;
  const currentValue = computed(() => options.modelValue() ?? localValue.value);
  const filled = computed(() => currentValue.value !== "");
  const disabled = computed(() => options.disabled() || (field?.disabled() ?? false) || fieldsetDisabled.value);
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required() || (field?.required() ?? false));

  let writing = false;

  const actor = createActor(inputMachine, {
    input: {
      onReset: handleReset,
      onResetReconcile: handleResetReconcile,
    },
  });
  actor.start();

  const isComposingState = () => actor.getSnapshot().matches({ composition: "composing" });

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
      }
    });
  }

  function write(value: string, reason: InputValueChangeReason, event?: Event): boolean {
    const el = options.element.value;
    if (el?.type === "file" && value !== "") return false;
    if (value === currentValue.value) return false;
    if (!emitChange(value, reason, event)) return false;
    actor.send({ type: "USER_EDIT" });
    if (!isControlled()) localValue.value = value;
    if (el !== null && el.value !== value) {
      withWriting(() => writeTextValue(el, value, { asUser: true }));
    }
    if (isControlled() && el !== null) {
      scheduleControlledSync(el, value);
    }
    return true;
  }

  function handleCompositionStart(): void {
    actor.send({ type: "COMPOSITION_START" });
  }

  function handleInput(event: Event): void {
    if (writing) return;
    const el = options.element.value;
    if (el === null) return;
    const composing = event instanceof InputEvent && event.isComposing;
    if (composing) actor.send({ type: "COMPOSITION_START" });
    const previous = currentValue.value;
    const next = el.value;
    if (next === previous) return;
    actor.send({ type: "USER_EDIT" });
    if (emitChange(next, "input-change", event)) {
      if (!isControlled()) {
        localValue.value = next;
      } else if (!composing && !isComposingState()) {
        scheduleControlledSync(el, next);
      }
      return;
    }
    if (composing || isComposingState()) return;
    withWriting(() => restoreInputValue(el, previous, next));
  }

  function handleCompositionEnd(event: Event): void {
    actor.send({ type: "COMPOSITION_END" });
    const el = options.element.value;
    if (el === null) return;
    const previous = currentValue.value;
    const next = el.value;
    if (next === previous) return;
    actor.send({ type: "USER_EDIT" });
    if (emitChange(next, "input-change", event)) {
      if (!isControlled()) {
        localValue.value = next;
      } else {
        scheduleControlledSync(el, next);
      }
      return;
    }
    withWriting(() => restoreInputValue(el, previous, next));
  }

  function handleReset(): void {
    const el = options.element.value;
    if (el === null) return;
    const target = options.defaultValue() ?? (isControlled() ? initialDefault.value : el.value);
    if (target === currentValue.value) {
      if (el.value !== target) withWriting(() => writeTextValue(el, target));
      group?.sync();
      return;
    }
    if (!emitChange(target, "reset")) {
      withWriting(() => writeTextValue(el, currentValue.value));
      group?.sync();
      return;
    }
    if (!isControlled()) {
      localValue.value = target;
      if (el.value !== target) withWriting(() => writeTextValue(el, target));
      group?.sync();
      return;
    }
    if (el.value !== target) withWriting(() => writeTextValue(el, target));
    group?.sync();
    scheduleControlledSync(el, target);
  }

  function handleResetReconcile(): void {
    const el = options.element.value;
    const controlled = options.modelValue();
    if (el !== null && controlled !== undefined && el.value !== controlled) {
      withWriting(() => writeTextValue(el, controlled));
    }
    group?.sync();
  }

  watch(
    () => options.defaultValue(),
    (next) => {
      initialDefault.value = next ?? initialControlled ?? "";
      const el = options.element.value;
      if (el === null) return;
      if (isControlled()) {
        const controlled = options.modelValue();
        if (next !== undefined && el.defaultValue !== next) {
          withWriting(() => {
            el.defaultValue = next;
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
      actor.send({ type: "MODEL_CHANGE" });
      if (isComposingState()) return;
      const el = options.element.value;
      if (el !== null && el.value !== next) {
        if (
          options.modelModifiers()?.trim &&
          el.ownerDocument.activeElement === el &&
          el.value.trim() === next
        ) {
          return;
        }
        withWriting(() => writeTextValue(el, next));
      }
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

  let cleanups: (() => void)[] = [];

  onMounted(() => {
    const el = options.element.value;
    if (el === null) return;

    if (isControlled()) {
      const controlled = options.modelValue()!;
      const explicitDefault = options.defaultValue();
      const typedBeforeHydration = el.value !== el.defaultValue && el.value !== controlled;
      if (typedBeforeHydration) {
        const adopted = el.value;
        if (explicitDefault !== undefined && el.defaultValue !== explicitDefault) {
          withWriting(() => {
            el.defaultValue = explicitDefault;
            el.value = adopted;
          });
        }
        if (emitChange(adopted, "input-change")) {
          scheduleControlledSync(el, adopted);
        } else {
          withWriting(() => {
            el.value = controlled;
          });
        }
      } else {
        withWriting(() => {
          if (explicitDefault !== undefined && el.defaultValue !== explicitDefault) {
            el.defaultValue = explicitDefault;
          }
          el.value = controlled;
        });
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

    const resetRoot = el.getRootNode();
    const onFormReset = (event: Event) => {
      if (el.form !== null && event.target === el.form) {
        actor.send({ type: "RESET_SCHEDULED", event });
      }
    };
    resetRoot.addEventListener("reset", onFormReset, true);

    cleanups = [
      () => {
        textFieldClearTargets.delete(el);
      },
      () => {
        field?.register(null);
      },
      stopValueWatch,
      stopFieldsets,
      () => {
        resetRoot.removeEventListener("reset", onFormReset, true);
      },
    ];
  });

  onBeforeUnmount(() => {
    for (const cleanup of cleanups) cleanup();
    cleanups = [];
    actor.stop();
  });

  const defaultAttr = computed(() => {
    if (initialControlled !== undefined) {
      return initialControlled !== "" ? initialControlled : undefined;
    }
    return options.defaultValue();
  });

  const bindings = computed<Record<string, unknown>>(() => {
    const {
      "aria-describedby": rawDescribedBy,
      "aria-labelledby": rawLabelledBy,
      "aria-invalid": rawInvalid,
      ...restAttrs
    } = options.attrs;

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

    return mergeProps(ownBindings, restAttrs);
  });

  return {
    bindings,
    getValue: () => currentValue.value,
    setValue: (value: string) => write(value, "imperative"),
    clear: () => write("", "imperative"),
    focus: () => options.element.value?.focus(),
  };
}

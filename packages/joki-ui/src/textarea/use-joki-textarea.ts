// Textarea behavior composable for JokiTextarea.
//
// Designed from Vercel's ui-sdk textarea (https://github.com/vercel-labs/ui,
// packages/core/src/components/input/input.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.

import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type ComputedRef, type ShallowRef } from "vue";
import { createActor } from "xstate";
import { useFieldControl, type FieldControlAttrs } from "../field/field-context.js";
import { watchControlValue, watchFieldsetDisabled, watchFormReset } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { textareaEditMachine } from "./textarea-edit-machine.js";

export type TextareaSubmitOn = "none" | "enter" | "mod+enter";

export interface TextareaSubmitDetails {
  readonly event: KeyboardEvent;
}

export interface JokiTextareaOptions {
  readonly element: Readonly<ShallowRef<HTMLTextAreaElement | null>>;
  readonly modelValue: () => string | undefined;
  readonly defaultValue: () => string | undefined;
  readonly autoResize: () => boolean;
  readonly submitOn: () => TextareaSubmitOn;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly modelModifiers: () => Readonly<Record<string, boolean>> | undefined;
  readonly onUpdateModelValue: (value: string) => void;
  readonly onSubmit: () => ((value: string, details: TextareaSubmitDetails) => void) | undefined;
}

export interface JokiTextareaState {
  readonly initialText: string;
  readonly filled: ComputedRef<boolean>;
  readonly disabled: ComputedRef<boolean>;
  readonly readonly: ComputedRef<boolean>;
  readonly required: ComputedRef<boolean>;
  readonly attrs: ComputedRef<Record<string, unknown>>;
  readonly fieldAttrs: (callSiteAttrs: Record<string, unknown>) => FieldControlAttrs | null;
  focus(): void;
}

function supportsFieldSizing(): boolean {
  return typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("field-sizing", "content");
}

function measureContentHeight(el: HTMLTextAreaElement): number {
  const style = getComputedStyle(el);
  if (style.boxSizing === "border-box") {
    const borderTop = Number.parseFloat(style.borderTopWidth) || 0;
    const borderBottom = Number.parseFloat(style.borderBottomWidth) || 0;
    return el.scrollHeight + borderTop + borderBottom;
  }
  const paddingTop = Number.parseFloat(style.paddingTop) || 0;
  const paddingBottom = Number.parseFloat(style.paddingBottom) || 0;
  return Math.max(0, el.scrollHeight - paddingTop - paddingBottom);
}

function fitContentHeight(el: HTMLTextAreaElement): void {
  el.style.height = "auto";
  el.style.height = `${measureContentHeight(el)}px`;
}

function matchesSubmitShortcut(event: KeyboardEvent, submitOn: TextareaSubmitOn): boolean {
  if (submitOn === "none" || event.key !== "Enter") return false;
  if (submitOn === "enter") {
    return !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey;
  }
  return (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey;
}

function asNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function adjustedCaret(next: string, typed: string, selectionEnd: number): number {
  if (next.length === typed.length) return selectionEnd;
  if (next.slice(0, selectionEnd) === typed.slice(0, selectionEnd)) return Math.min(selectionEnd, next.length);
  return Math.max(0, Math.min(next.length, next.length - (typed.length - selectionEnd)));
}

export function useJokiTextarea(options: JokiTextareaOptions): JokiTextareaState {
  const field = useFieldControl();
  const initialText = options.modelValue() ?? options.defaultValue() ?? "";

  const uncontrolledValue = shallowRef(initialText);
  const fieldsetDisabled = shallowRef(false);

  const isControlled = () => options.modelValue() !== undefined;
  const currentValue = computed(() => options.modelValue() ?? uncontrolledValue.value);
  const filled = computed(() => currentValue.value.length > 0);
  const isDisabled = computed(() => options.disabled() || Boolean(field?.disabled()) || fieldsetDisabled.value);
  const nativeDisabled = computed(() => options.disabled() || Boolean(field?.disabled()));
  const isReadonly = computed(() => options.readonly());
  const isRequired = computed(() => options.required() || Boolean(field?.required()));

  const editActor = createActor(textareaEditMachine);
  editActor.start();

  let stopFallbackResize: (() => void) | undefined;
  let fitFallback: (() => void) | undefined;
  let syncingControlled = false;
  let resetWatcher: ReturnType<typeof watchFormReset> | undefined;

  function writeElementValue(el: HTMLTextAreaElement, value: string, caret?: number): void {
    if (el.value !== value) {
      syncingControlled = true;
      el.value = value;
      syncingControlled = false;
    }
    if (caret !== undefined && el.ownerDocument.activeElement === el) {
      el.setSelectionRange?.(caret, caret);
    }
  }

  function matchesTrimmed(domValue: string, model: string): boolean {
    return Boolean(options.modelModifiers()?.trim) && domValue.trim() === model;
  }

  function syncValueFromElement(el: HTMLTextAreaElement): void {
    if (!isControlled()) {
      uncontrolledValue.value = el.value;
    }
    fitFallback?.();
  }

  function startFallbackResize(el: HTMLTextAreaElement): void {
    if (stopFallbackResize !== undefined) return;
    let lastWidth = -1;
    const fit = () => {
      if (!el.isConnected) return;
      fitContentHeight(el);
    };
    fitFallback = fit;

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(([entry]) => {
        if (!entry) return;
        const width = entry.contentRect.width;
        if (width === lastWidth) return;
        lastWidth = width;
        fit();
      });
      observer.observe(el);
    }

    stopFallbackResize = () => {
      observer?.disconnect();
      el.style.removeProperty("height");
      fitFallback = undefined;
      stopFallbackResize = undefined;
    };
  }

  function syncAutoResize(el: HTMLTextAreaElement): void {
    if (!options.autoResize() || supportsFieldSizing()) {
      stopFallbackResize?.();
      return;
    }
    startFallbackResize(el);
  }

  function scheduleSettle(el: HTMLTextAreaElement): void {
    void nextTick().then(() => {
      const snapshot = editActor.getSnapshot();
      if (!snapshot.matches("reconciling") || snapshot.context.pending === null) return;
      const pending = snapshot.context.pending;
      editActor.send({ type: "SETTLE" });
      const controlled = options.modelValue();
      if (controlled === undefined) return;
      if (controlled === pending.typed || matchesTrimmed(el.value, controlled)) return;
      const caret = adjustedCaret(controlled, pending.typed, pending.selectionEnd);
      writeElementValue(el, controlled, caret);
      fitFallback?.();
    });
  }

  function commitElementValue(el: HTMLTextAreaElement, source: "input" | "compositionend", isComposingEvent: boolean): void {
    const typed = el.value;
    if (!isControlled()) {
      if (source === "compositionend") editActor.send({ type: "RESET" });
      uncontrolledValue.value = typed;
      fitFallback?.();
      return;
    }
    const selectionEnd = el.selectionStart ?? typed.length;
    if (source === "compositionend") {
      editActor.send({ type: "COMPOSITION_END", typed, selectionEnd });
    } else if (!isComposingEvent) {
      editActor.send({ type: "INPUT", typed, selectionEnd });
    }
    if (typed !== options.modelValue()) {
      options.onUpdateModelValue(typed);
    }
    fitFallback?.();
    if (editActor.getSnapshot().matches("reconciling")) {
      scheduleSettle(el);
    }
  }

  function onInput(event: Event): void {
    const el = options.element.value;
    if (el === null) return;
    resetWatcher?.invalidate();
    commitElementValue(el, "input", Boolean((event as InputEvent).isComposing));
  }

  function onCompositionStart(): void {
    editActor.send({ type: "COMPOSITION_START" });
  }

  function onCompositionEnd(): void {
    const el = options.element.value;
    if (el === null) return;
    commitElementValue(el, "compositionend", false);
  }

  function onBlur(): void {
    const el = options.element.value;
    if (el === null || !isControlled() || !options.modelModifiers()?.trim) return;
    const controlled = options.modelValue();
    if (controlled !== undefined && el.value !== controlled && matchesTrimmed(el.value, controlled)) {
      writeElementValue(el, controlled);
      fitFallback?.();
    }
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || isDisabled.value || isInputMethodKeydown(event)) return;
    if (!matchesSubmitShortcut(event, options.submitOn())) return;
    const el = options.element.value;
    if (el === null) return;
    const submitHandler = options.onSubmit();
    const form = el.form;
    if (submitHandler === undefined && form === null) return;
    event.preventDefault();
    if (submitHandler !== undefined) {
      submitHandler(el.value, { event });
    } else {
      form?.requestSubmit();
    }
  }

  const baseAttrs = computed<Record<string, unknown>>(() => ({
    name: options.name() ?? field?.name(),
    form: options.form(),
    disabled: nativeDisabled.value || undefined,
    readonly: isReadonly.value || undefined,
    required: options.required() || undefined,
    "data-filled": filled.value ? "" : undefined,
    "data-disabled": isDisabled.value ? "" : undefined,
    "data-readonly": isReadonly.value ? "" : undefined,
    "data-required": isRequired.value ? "" : undefined,
    style: options.autoResize() ? { "field-sizing": "content" } : undefined,
    onInput,
    onCompositionstart: onCompositionStart,
    onCompositionend: onCompositionEnd,
    onBlur,
    onKeydown,
  }));

  function fieldAttrs(callSiteAttrs: Record<string, unknown>): FieldControlAttrs | null {
    if (field === null) return null;
    return field.attrs({
      id: asNonEmptyString(callSiteAttrs.id),
      name: options.name() ?? asNonEmptyString(callSiteAttrs.name),
      disabled: options.disabled() ? true : undefined,
      ariaLabel: asNonEmptyString(callSiteAttrs["aria-label"]),
      ariaLabelledBy: asNonEmptyString(callSiteAttrs["aria-labelledby"]),
      ariaDescribedBy: asNonEmptyString(callSiteAttrs["aria-describedby"]),
    });
  }

  let cleanups: (() => void)[] = [];

  onMounted(() => {
    const el = options.element.value;
    if (el === null) return;

    field?.register(el);

    // Normalize `defaultValue` newlines to match the HTML textarea `value` getter's CRLF -> LF conversion so
    // `el.value !== normalizedDefault` is true only when the user or browser modified the textarea before hydration.
    if (el.value !== el.defaultValue.replace(/\r\n?/g, "\n")) {
      if (isControlled()) {
        options.onUpdateModelValue(el.value);
      } else {
        uncontrolledValue.value = el.value;
      }
    } else if (isControlled()) {
      const controlled = options.modelValue()!;
      if (el.value !== controlled.replace(/\r\n?/g, "\n")) {
        writeElementValue(el, controlled);
      }
    }

    syncAutoResize(el);

    const stopValueWatch = watchControlValue(el, () => {
      if (syncingControlled) return;
      syncValueFromElement(el);
    });

    const stopFieldsets = watchFieldsetDisabled(el, (disabled) => {
      fieldsetDisabled.value = disabled;
    });

    resetWatcher = watchFormReset(
      el,
      () => el.form,
      () => {
        editActor.send({ type: "RESET" });
        const target = options.defaultValue() ?? el.value;
        if (isControlled()) {
          if (target !== options.modelValue()) {
            options.onUpdateModelValue(target);
          }
          void nextTick().then(() => {
            const controlled = options.modelValue();
            writeElementValue(el, controlled ?? target);
            fitFallback?.();
            field?.checkValidity();
          });
          return;
        }
        writeElementValue(el, target);
        uncontrolledValue.value = target;
        fitFallback?.();
        field?.checkValidity();
      },
    );

    const stopModelWatch = watch(
      () => options.modelValue(),
      (next) => {
        if (next === undefined) return;
        const snapshot = editActor.getSnapshot();
        if (snapshot.matches("composing")) return;
        const pending = snapshot.context.pending;
        editActor.send({ type: "MODEL_SYNC" });
        if (matchesTrimmed(el.value, next)) {
          field?.checkValidity();
          return;
        }
        if (el.value !== next) {
          const caret = pending !== null ? adjustedCaret(next, pending.typed, pending.selectionEnd) : undefined;
          writeElementValue(el, next, caret);
          fitFallback?.();
        }
        field?.checkValidity();
      },
      { flush: "post" },
    );

    const stopAutoResizeWatch = watch(
      () => options.autoResize(),
      () => {
        syncAutoResize(el);
        if (options.autoResize()) fitFallback?.();
      },
      { flush: "post" },
    );

    cleanups = [
      () => field?.register(null),
      stopValueWatch,
      stopFieldsets,
      () => {
        resetWatcher?.stop();
        resetWatcher = undefined;
      },
      stopModelWatch,
      stopAutoResizeWatch,
      () => stopFallbackResize?.(),
    ];
  });

  onBeforeUnmount(() => {
    for (const cleanup of cleanups) cleanup();
    cleanups = [];
    editActor.stop();
  });

  return {
    initialText,
    filled,
    disabled: isDisabled,
    readonly: isReadonly,
    required: isRequired,
    attrs: baseAttrs,
    fieldAttrs,
    focus: () => options.element.value?.focus(),
  };
}

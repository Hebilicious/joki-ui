// Textarea behavior composable for JokiTextarea.
//
// Designed from Vercel's ui-sdk textarea (https://github.com/vercel-labs/ui,
// packages/core/src/components/input/input.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.

import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type ComputedRef, type ShallowRef } from "vue";
import { createActor } from "xstate";
import { useFieldControl, type FieldControlAttrs } from "../field/field-context.js";
import type { InputModelModifiers } from "../input/input-context.js";
import { createCancelableDetails, type CancelableChangeDetails } from "../shared/controllable.js";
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
  readonly modelModifiers: () => InputModelModifiers | undefined;
  readonly onBeforeChange?: ((value: string, details: CancelableChangeDetails) => void) | undefined;
  readonly onUpdateModelValue: (value: string) => void;
  readonly onSubmit: () => ((value: string, details: TextareaSubmitDetails) => void) | undefined;
}

export interface JokiTextareaState {
  readonly initialText: string;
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
  const initialControlled = options.modelValue();
  const initialText = initialControlled ?? options.defaultValue() ?? "";

  const uncontrolledValue = shallowRef(initialText);
  const fieldsetDisabled = shallowRef(false);

  const isControlled = () => options.modelValue() !== undefined;
  const isDisabled = computed(() => options.disabled() || Boolean(field?.disabled()) || fieldsetDisabled.value);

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
      if (controlled === undefined || controlled === pending.typed || matchesTrimmed(el.value, controlled)) return;
      writeElementValue(el, controlled, adjustedCaret(controlled, pending.typed, pending.selectionEnd));
      fitFallback?.();
    });
  }

  function commitElementValue(el: HTMLTextAreaElement, source: "input" | "compositionend", isComposingEvent: boolean): void {
    const typed = el.value;
    const selectionEnd = el.selectionStart ?? typed.length;
    const current = isControlled() ? (options.modelValue() ?? "") : uncontrolledValue.value;
    if (typed !== current && options.onBeforeChange !== undefined) {
      const details = createCancelableDetails();
      options.onBeforeChange(typed, details);
      if (details.canceled) {
        if (source === "compositionend") editActor.send({ type: "RESET" });
        writeElementValue(el, current, adjustedCaret(current, typed, selectionEnd));
        fitFallback?.();
        return;
      }
    }
    if (!isControlled()) {
      if (source === "compositionend") editActor.send({ type: "RESET" });
      uncontrolledValue.value = typed;
      if (typed !== current) {
        options.onUpdateModelValue(typed);
      }
      fitFallback?.();
      return;
    }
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

  const baseAttrs = computed<Record<string, unknown>>(() => {
    const filled = (options.modelValue() ?? uncontrolledValue.value).length > 0;
    const required = options.required() || Boolean(field?.required());
    return {
      name: options.name() ?? field?.name(),
      form: options.form(),
      disabled: options.disabled() || Boolean(field?.disabled()) || undefined,
      readonly: options.readonly() || undefined,
      required: options.required() || undefined,
      "data-filled": filled ? "" : undefined,
      "data-disabled": isDisabled.value ? "" : undefined,
      "data-readonly": options.readonly() ? "" : undefined,
      "data-required": required ? "" : undefined,
      style: options.autoResize() ? { "field-sizing": "content" } : undefined,
      onInput,
      onCompositionstart: onCompositionStart,
      onCompositionend: onCompositionEnd,
      onKeydown,
    };
  });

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
      if (!isControlled()) {
        uncontrolledValue.value = el.value;
      }
      options.onUpdateModelValue(el.value);
    } else if (isControlled()) {
      const controlled = options.modelValue()!;
      if (el.value !== controlled.replace(/\r\n?/g, "\n")) {
        writeElementValue(el, controlled);
      }
    }

    syncAutoResize(el);

    const stopValueWatch = watchControlValue(el, () => {
      if (syncingControlled) return;
      if (!isControlled()) uncontrolledValue.value = el.value;
      fitFallback?.();
    });

    const stopFieldsets = watchFieldsetDisabled(el, (disabled) => {
      fieldsetDisabled.value = disabled;
    });

    resetWatcher = watchFormReset(
      el,
      () => el.form,
      () => {
        editActor.send({ type: "RESET" });
        const target = options.defaultValue() ?? initialControlled ?? "";
        const current = isControlled() ? (options.modelValue() ?? "") : uncontrolledValue.value;
        if (target !== current) {
          if (options.onBeforeChange !== undefined) {
            const details = createCancelableDetails();
            options.onBeforeChange(target, details);
            if (details.canceled) {
              writeElementValue(el, current);
              fitFallback?.();
              return;
            }
          }
          if (!isControlled()) {
            uncontrolledValue.value = target;
          }
          options.onUpdateModelValue(target);
        }
        if (isControlled()) {
          void nextTick().then(() => {
            writeElementValue(el, options.modelValue() ?? target);
            fitFallback?.();
          });
          return;
        }
        writeElementValue(el, target);
        fitFallback?.();
      },
    );

    const stopModelWatch = watch(
      () => options.modelValue(),
      (next) => {
        if (next === undefined) return;
        const snapshot = editActor.getSnapshot();
        if (snapshot.matches("composing")) return;
        const pending = snapshot.context.pending;
        editActor.send({ type: "SETTLE" });
        if (matchesTrimmed(el.value, next)) return;
        if (el.value !== next) {
          const caret = pending !== null ? adjustedCaret(next, pending.typed, pending.selectionEnd) : undefined;
          writeElementValue(el, next, caret);
          fitFallback?.();
        }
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
    attrs: baseAttrs,
    fieldAttrs,
    focus: () => options.element.value?.focus(),
  };
}

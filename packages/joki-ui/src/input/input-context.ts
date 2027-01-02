// Shared context, types, and text-control write helpers for JokiInput, JokiInputGroup, and JokiInputClear.
//
// Designed from Vercel's ui-sdk input & text-field foundation (https://github.com/vercel-labs/ui,
// packages/core/src/components/input/input.ts, packages/core/src/foundation/forms/text-field.ts, and
// packages/core/src/foundation/forms/value.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.
import type { InjectionKey } from "vue";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type InputValueChangeReason = "input-change" | "clear-press" | "reset" | "imperative" | (string & {});

export interface InputValueChangeDetails {
  readonly reason: InputValueChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface InputModelModifiers {
  readonly trim?: boolean | undefined;
}

export interface InputGroupDataAttrs {
  readonly "data-filled": "" | undefined;
  readonly "data-disabled": "" | undefined;
  readonly "data-readonly": "" | undefined;
}

export interface InputGroupContext {
  readonly canClear: () => boolean;
  readonly dataAttrs: () => InputGroupDataAttrs;
  readonly clear: (event?: Event) => void;
  readonly registerClear: () => () => void;
  readonly sync: () => void;
}

export const INPUT_GROUP: InjectionKey<InputGroupContext> = Symbol("joki-input-group");

export type TextControl = HTMLInputElement | HTMLTextAreaElement;

export type ClearTarget = (event?: Event) => boolean;

export const textFieldClearTargets = new WeakMap<TextControl, ClearTarget>();

export function createValueChangeDetails(
  reason: InputValueChangeReason,
  event?: Event,
): InputValueChangeDetails {
  let isCanceled = false;
  return {
    reason,
    event,
    cancel() {
      isCanceled = true;
    },
    get canceled() {
      return isCanceled;
    },
  };
}

export function writeTextValue(
  el: TextControl,
  value: string,
  options?: { readonly asUser?: boolean },
): void {
  if (options?.asUser) {
    const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value");
    if (descriptor?.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  if (el.value !== value) {
    el.value = value;
  }
}

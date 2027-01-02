// The component custom validity preservation follows Vercel's ui-sdk form foundation
// (https://github.com/vercel-labs/ui, packages/core/src/foundation/forms/form.ts,
// commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
// the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).

import { markRaw, shallowRef, toRaw, type ComputedRef, type InjectionKey, type ShallowRef } from "vue";
import type {
  CalendarChangeOptions,
  CalendarMonthChangeReason,
} from "../calendar/calendar-context.js";
import type { PartElements } from "../shared/context.js";
import { formatDate, type ISODate, type ISOMonth } from "../shared/date/index.js";
import type { PlacementOptions } from "../shared/placement.js";

export type DatePickerSlotIndex = 0 | 1;

export type DatePickerMode = "single" | "range";

export type DatePickerValue<Mode extends DatePickerMode = DatePickerMode> =
  Mode extends "range" ? [ISODate, ISODate] | null : ISODate | null;

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type DatePickerValueChangeReason =
  | "item-press"
  | "input-commit"
  | "preset-press"
  | "clear-press"
  | "reset"
  | "imperative"
  | (string & {});

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type DatePickerMonthChangeReason =
  | CalendarMonthChangeReason
  | "input-commit"
  | "preset-press"
  | (string & {});

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type DatePickerOpenChangeReason =
  | "trigger-press"
  | "item-press"
  | "preset-press"
  | "outside-press"
  | "escape-key"
  | "imperative"
  | (string & {});

export type DatePickerDismissReason = "escape-key" | "outside-press" | (string & {});

export interface DatePickerDismissAttemptDetails {
  readonly reason: DatePickerDismissReason;
  readonly event?: Event | undefined;
}

export interface DatePickerState<Mode extends DatePickerMode = DatePickerMode> {
  readonly value: DatePickerValue<Mode>;
  readonly mode: Mode;
  readonly open: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly invalid: boolean;
}

export interface DatePickerTriggerState {
  readonly open: boolean;
  readonly disabled: boolean;
}

export interface DatePickerContentState {
  readonly open: boolean;
}

export interface DatePickerHintState {
  readonly placeholder: string;
  readonly example: string;
}

export interface DatePickerClearState {
  readonly empty: boolean;
  readonly disabled: boolean;
}

export interface DatePickerPresetState {
  readonly selected: boolean;
  readonly disabled: boolean;
}

export interface DatePickerPublicApi {
  readonly isOpen: () => boolean;
  readonly setOpen: (
    open: boolean,
    options?: CalendarChangeOptions<DatePickerOpenChangeReason>,
  ) => boolean;
  readonly open: (options?: CalendarChangeOptions<DatePickerOpenChangeReason>) => boolean;
  readonly close: (options?: CalendarChangeOptions<DatePickerOpenChangeReason>) => boolean;
  readonly toggle: (options?: CalendarChangeOptions<DatePickerOpenChangeReason>) => boolean;
  readonly getValue: () => DatePickerValue;
  readonly setValue: (
    value: DatePickerValue,
    options?: CalendarChangeOptions<DatePickerValueChangeReason>,
  ) => boolean;
  readonly clear: (options?: CalendarChangeOptions<DatePickerValueChangeReason>) => boolean;
  readonly getMonth: () => ISOMonth;
  readonly setMonth: (
    month: ISOMonth,
    options?: CalendarChangeOptions<DatePickerMonthChangeReason>,
  ) => boolean;
  readonly previous: (options?: CalendarChangeOptions<DatePickerMonthChangeReason>) => boolean;
  readonly next: (options?: CalendarChangeOptions<DatePickerMonthChangeReason>) => boolean;
  readonly focus: (date?: ISODate) => void;
}

export interface DatePickerFamily {
  readonly elements: PartElements;
  readonly hintId: string;
  readonly activeHintId: ComputedRef<string | undefined>;
  readonly open: ComputedRef<boolean>;
  readonly state: ComputedRef<DatePickerState>;
  readonly months: ComputedRef<number>;
  readonly hintState: ComputedRef<DatePickerHintState>;
  readonly clearState: ComputedRef<DatePickerClearState>;
  readonly triggerLabel: ComputedRef<string>;
  readonly dialogLabel: ComputedRef<string>;
  readonly inputAttrs: (index: DatePickerSlotIndex) => Record<string, unknown>;
  readonly presetState: (value: DatePickerValue) => DatePickerPresetState;
  readonly registerInput: (index: DatePickerSlotIndex, el: HTMLInputElement | null) => void;
  readonly registerTrigger: (el: HTMLElement | null) => void;
  readonly registerHint: (id: string) => () => void;
  readonly setContentPlacement: (getter: () => PlacementOptions | undefined) => () => void;
  readonly onTriggerClick: (event: MouseEvent) => void;
  readonly onClearClick: (event: MouseEvent) => void;
  readonly onPresetClick: (value: DatePickerValue, event: MouseEvent) => void;
  readonly onEscapeKey: (event?: KeyboardEvent) => void;
  readonly onExitComplete: () => void;
}

export const DATE_PICKER: InjectionKey<DatePickerFamily> = Symbol("joki-date-picker");

export const INVALID_DATE_MESSAGE = "Enter a valid date.";

export function valueKey(value: unknown): string {
  return JSON.stringify(value ?? null);
}

export function shortDate(date: ISODate, locale: string): string {
  return formatDate(date, locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).replace(/[\u200E\u200F]/g, "");
}

const heldValidityMessages = new WeakMap<HTMLInputElement, { message: string; app: string }>();

export function setComponentValidity(el: HTMLInputElement, message: string): boolean {
  const held = heldValidityMessages.get(el);
  if ((held?.message ?? "") === message) return false;
  if (message !== "") {
    if (held !== undefined) {
      held.message = message;
    } else {
      heldValidityMessages.set(el, {
        message,
        app: el.validity.customError ? el.validationMessage : "",
      });
    }
    el.setCustomValidity(message);
  } else if (held !== undefined) {
    heldValidityMessages.delete(el);
    if (!el.willValidate || el.validationMessage === held.message) {
      el.setCustomValidity(held.app);
    }
  }
  return true;
}

declare const DATE_PICKER_CONTROLLER_BRAND: unique symbol;

export interface DatePickerController extends Omit<DatePickerPublicApi, "getMonth"> {
  readonly [DATE_PICKER_CONTROLLER_BRAND]: true;
  readonly getMonth: () => ISOMonth | null;
}

const datePickerControllers = new WeakMap<DatePickerController, ShallowRef<DatePickerPublicApi | null>>();

export function attachDatePickerController(
  controller: DatePickerController,
  api: DatePickerPublicApi,
): () => void {
  const slot = datePickerControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function createDatePickerController(): DatePickerController {
  const api = shallowRef<DatePickerPublicApi | null>(null);
  const raw: Omit<DatePickerPublicApi, "getMonth"> & { readonly getMonth: () => ISOMonth | null } = {
    isOpen: () => api.value?.isOpen() ?? false,
    setOpen: (open, options) => api.value?.setOpen(open, options) ?? false,
    open: (options) => api.value?.open(options) ?? false,
    close: (options) => api.value?.close(options) ?? false,
    toggle: (options) => api.value?.toggle(options) ?? false,
    getValue: () => api.value?.getValue() ?? null,
    setValue: (value, options) => api.value?.setValue(value, options) ?? false,
    clear: (options) => api.value?.clear(options) ?? false,
    getMonth: () => api.value?.getMonth() ?? null,
    setMonth: (month, options) => api.value?.setMonth(month, options) ?? false,
    previous: (options) => api.value?.previous(options) ?? false,
    next: (options) => api.value?.next(options) ?? false,
    focus: (date) => api.value?.focus(date),
  };
  const controller = markRaw(raw) as DatePickerController;
  datePickerControllers.set(controller, api);
  return controller;
}

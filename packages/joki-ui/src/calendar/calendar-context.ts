import { markRaw, shallowRef, toRaw, type ComputedRef, type InjectionKey, type ShallowRef } from "vue";
import type { ISODate, ISOMonth } from "../shared/date/index.js";
import type {
  CalendarDayState,
  CalendarGridState,
  CalendarHeadingState,
  CalendarSelectState,
  CalendarState,
  CalendarStepState,
  CalendarValue,
  CalendarWeekdayState,
} from "./calendar-model.js";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type CalendarValueChangeReason = "item-press" | "imperative" | (string & {});

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type CalendarMonthChangeReason =
  | "previous-press"
  | "next-press"
  | "list-navigation"
  | "item-press"
  | "select-change"
  | "imperative"
  | (string & {});

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type CalendarFocusedChangeReason =
  | "list-navigation"
  | "item-press"
  | "focus-in"
  | "imperative"
  | (string & {});

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type CalendarAnchorChangeReason = "item-press" | "escape-key" | (string & {});

export interface CalendarChangeDetails<Reason extends string = string> {
  readonly reason: Reason;
  readonly event?: Event | undefined;
  readonly canceled: boolean;
  cancel(): void;
}

export interface CalendarChangeOptions<Reason extends string = string> {
  readonly reason?: Reason | undefined;
  readonly event?: Event | undefined;
}

export interface CalendarPublicApi<
  ValueReason extends string = CalendarValueChangeReason,
  MonthReason extends string = CalendarMonthChangeReason,
> {
  readonly getValue: () => CalendarValue;
  readonly setValue: (
    value: CalendarValue,
    options?: CalendarChangeOptions<ValueReason>,
  ) => boolean;
  readonly getMonth: () => ISOMonth;
  readonly setMonth: (
    month: ISOMonth,
    options?: CalendarChangeOptions<MonthReason>,
  ) => boolean;
  readonly previous: (options?: CalendarChangeOptions<MonthReason>) => boolean;
  readonly next: (options?: CalendarChangeOptions<MonthReason>) => boolean;
  readonly focus: (date?: ISODate) => void;
}

export interface CalendarFamily {
  readonly id: string;
  readonly state: ComputedRef<CalendarState>;
  readonly months: ComputedRef<number>;
  readonly headingState: ComputedRef<CalendarHeadingState>;
  readonly stepState: (direction: -1 | 1) => CalendarStepState;
  readonly pressStep: (direction: -1 | 1, event: Event) => void;
  readonly selectState: (kind: "month" | "year") => CalendarSelectState;
  readonly selectChange: (kind: "month" | "year", value: number, event: Event) => void;
  readonly gridState: (offset: number) => CalendarGridState;
  readonly gridAttrs: (offset: number) => Record<string, string | undefined>;
  readonly weekdayState: (index: number) => CalendarWeekdayState;
  readonly dayState: (date: ISODate, offset: number) => CalendarDayState;
  readonly dayAttrs: (date: ISODate, offset: number) => Record<string, string | number | undefined>;
  readonly registerDay: (date: ISODate, outside: boolean, el: HTMLElement) => () => void;
  readonly onDayClick: (date: ISODate, offset: number, event: MouseEvent, el: HTMLElement | null) => void;
  readonly onDayKeydown: (date: ISODate, event: KeyboardEvent, el: HTMLElement | null) => void;
  readonly onDayPointerdown: (event: PointerEvent) => void;
  readonly onDayMousedown: (date: ISODate, event: MouseEvent) => void;
  readonly onDayPointerenter: (date: ISODate) => void;
  readonly onDayFocus: (date: ISODate, event: FocusEvent) => void;
}

export interface CalendarGridContext {
  readonly offset: () => number;
  readonly state: ComputedRef<CalendarGridState>;
}

export const CALENDAR: InjectionKey<CalendarFamily> = Symbol("joki-calendar");

export const CALENDAR_GRID: InjectionKey<CalendarGridContext> = Symbol("joki-calendar-grid");

declare const CALENDAR_CONTROLLER_BRAND: unique symbol;

export interface CalendarController extends Omit<CalendarPublicApi, "getMonth"> {
  readonly [CALENDAR_CONTROLLER_BRAND]: true;
  readonly getMonth: () => ISOMonth | null;
}

const calendarControllers = new WeakMap<CalendarController, ShallowRef<CalendarPublicApi | null>>();

export function attachCalendarController(
  controller: CalendarController,
  api: CalendarPublicApi,
): () => void {
  const slot = calendarControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function createCalendarController(): CalendarController {
  const api = shallowRef<CalendarPublicApi | null>(null);
  const raw: Omit<CalendarPublicApi, "getMonth"> & { readonly getMonth: () => ISOMonth | null } = {
    getValue: () => api.value?.getValue() ?? null,
    setValue: (value, options) => api.value?.setValue(value, options) ?? false,
    getMonth: () => api.value?.getMonth() ?? null,
    setMonth: (month, options) => api.value?.setMonth(month, options) ?? false,
    previous: (options) => api.value?.previous(options) ?? false,
    next: (options) => api.value?.next(options) ?? false,
    focus: (date) => api.value?.focus(date),
  };
  const controller = markRaw(raw) as CalendarController;
  calendarControllers.set(controller, api);
  return controller;
}

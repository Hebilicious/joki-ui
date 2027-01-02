// Pure calendar domain logic: value normalization, range validation, keyboard date navigation,
// month pagination, and grid week construction.
//
// Ported from Vercel's ui-sdk calendar model (https://github.com/vercel-labs/ui,
// packages/core/src/components/calendar/calendar-model.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0).

import {
  addDays,
  addMonths,
  addMonthsTo,
  addYears,
  clampDate,
  daysBetween,
  endOfMonth,
  endOfWeek,
  isISODate,
  monthGrid,
  monthOf,
  startOfWeek,
  type ISODate,
  type ISOMonth,
} from "../shared/date/index.js";

export type CalendarMode = "single" | "multiple" | "range";

export type CalendarValue<Mode extends CalendarMode = CalendarMode> =
  Mode extends "multiple"
    ? ISODate[]
    : Mode extends "range"
      ? [ISODate, ISODate] | null
      : ISODate | null;

export interface RangeRules {
  readonly minDays?: number | undefined;
  readonly maxDays?: number | undefined;
  readonly allowUnavailable: boolean;
  readonly isUnavailable: (date: ISODate) => boolean;
}

export interface CalendarGridCell {
  readonly date: ISODate;
  readonly outside: boolean;
  readonly hidden: boolean;
}

export interface CalendarSelectOption {
  readonly value: number;
  readonly label: string;
  readonly disabled: boolean;
}

export interface CalendarSelectState {
  readonly value: number;
  readonly options: readonly CalendarSelectOption[];
  readonly disabled: boolean;
}

export interface CalendarStepState {
  readonly month: ISOMonth;
  readonly disabled: boolean;
}

export interface CalendarHeadingState {
  readonly month: ISOMonth;
  readonly label: string;
}

export interface CalendarGridState {
  readonly month: ISOMonth;
  readonly label: string;
  readonly weekdays: readonly number[];
  readonly weeks: readonly (readonly CalendarGridCell[])[];
}

export interface CalendarWeekdayState {
  readonly weekday: number;
  readonly label: string;
  readonly name: string;
}

export interface CalendarDayState {
  readonly date: ISODate;
  readonly label: string;
  readonly selected: boolean;
  readonly today: boolean;
  readonly outside: boolean;
  readonly disabled: boolean;
  readonly unavailable: boolean;
  readonly rangeStart: boolean;
  readonly rangeEnd: boolean;
  readonly inRange: boolean;
}

export interface CalendarState<Mode extends CalendarMode = CalendarMode> {
  readonly value: CalendarValue<Mode>;
  readonly month: ISOMonth;
  readonly mode: Mode;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly focused: ISODate | null;
  readonly anchor: ISODate | null;
}

export function selectedDates(value: unknown): ISODate[] {
  if (typeof value === "string") {
    return isISODate(value) ? [value] : [];
  }
  if (!Array.isArray(value)) return [];
  return value.filter(isISODate).sort();
}

export function normalizeValue(mode: CalendarMode, value: unknown): CalendarValue {
  const dates = selectedDates(value);
  if (mode === "multiple") {
    return [...new Set(dates)];
  }
  if (mode === "range") {
    return dates.length === 2 ? [dates[0]!, dates[1]!] : null;
  }
  return dates[0] ?? null;
}

export function sameCalendarValue(a: CalendarValue, b: CalendarValue): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((date, index) => date === b[index]);
  }
  return false;
}

export function isAllowedRange(start: ISODate, end: ISODate, rules: RangeRules): boolean {
  const span = daysBetween(start, end);
  const length = span + 1;
  if (rules.minDays !== undefined && length < rules.minDays) return false;
  if (rules.maxDays !== undefined && length > rules.maxDays) return false;
  if (rules.allowUnavailable) return true;
  for (let offset = 0; offset <= span; offset += 1) {
    if (rules.isUnavailable(addDays(start, offset))) return false;
  }
  return true;
}

export function rangeTo(
  anchor: ISODate,
  date: ISODate,
  rules: RangeRules,
): [ISODate, ISODate] | null {
  const range: [ISODate, ISODate] = date < anchor ? [date, anchor] : [anchor, date];
  return isAllowedRange(range[0], range[1], rules) ? range : null;
}

export function pressRange(
  anchor: ISODate | null,
  date: ISODate,
  rules: RangeRules,
): { readonly anchor: ISODate | null; readonly value: [ISODate, ISODate] | undefined } {
  if (anchor === null) {
    return { anchor: date, value: undefined };
  }
  const value = rangeTo(anchor, date, rules);
  return value !== null ? { anchor: null, value } : { anchor, value: undefined };
}

export function dateForKey(
  event: { readonly key: string; readonly shiftKey?: boolean | undefined },
  from: ISODate,
  options: { readonly rtl: boolean; readonly weekStartsOn: number },
): ISODate | undefined {
  const back = options.rtl ? 1 : -1;
  switch (event.key) {
    case "ArrowLeft":
      return addDays(from, back);
    case "ArrowRight":
      return addDays(from, -back);
    case "ArrowUp":
      return addDays(from, -7);
    case "ArrowDown":
      return addDays(from, 7);
    case "Home":
      return startOfWeek(from, options.weekStartsOn);
    case "End":
      return endOfWeek(from, options.weekStartsOn);
    case "PageUp":
      return event.shiftKey ? addYears(from, -1) : addMonths(from, -1);
    case "PageDown":
      return event.shiftKey ? addYears(from, 1) : addMonths(from, 1);
    default:
      return undefined;
  }
}

export function moveDate(
  event: { readonly key: string; readonly shiftKey?: boolean | undefined },
  from: ISODate,
  options: {
    readonly rtl: boolean;
    readonly weekStartsOn: number;
    readonly min?: ISODate | null | undefined;
    readonly max?: ISODate | null | undefined;
  },
): ISODate | undefined {
  const to = dateForKey(event, from, options);
  return to === undefined ? undefined : clampDate(to, options.min, options.max);
}

function monthsBetween(from: ISOMonth, to: ISOMonth): number {
  const [fromYear = 0, fromMonth = 1] = from.split("-").map(Number);
  const [toYear = 0, toMonth = 1] = to.split("-").map(Number);
  return (toYear - fromYear) * 12 + toMonth - fromMonth;
}

export function monthToShow(
  date: ISODate,
  first: ISOMonth,
  count: number,
  pageBy: "month" | "page",
): ISOMonth {
  const target = monthOf(date);
  const last = addMonthsTo(first, count - 1);
  if (target >= first && target <= last) return first;
  const offset = monthsBetween(first, target);
  if (pageBy === "page") {
    return addMonthsTo(first, Math.floor(offset / count) * count);
  }
  return target < first ? target : addMonthsTo(target, -(count - 1));
}

export function gridWeeks(
  month: ISOMonth,
  options: {
    readonly weekStartsOn: number;
    readonly fixedWeeks: boolean;
    readonly showOutsideDays: boolean;
    readonly first: boolean;
    readonly last: boolean;
  },
): CalendarGridCell[][] {
  const seen = new Set<ISODate>();
  return monthGrid(`${month}-01`, options).map((week) =>
    week.map((date) => {
      const duplicate = seen.has(date);
      seen.add(date);
      const outside = duplicate || monthOf(date) !== month;
      const hidden =
        duplicate ||
        (outside &&
          (!options.showOutsideDays || (date < `${month}-01` ? !options.first : !options.last)));
      return { date, outside, hidden };
    }),
  );
}

export function visibleRange(
  first: ISOMonth,
  count: number,
): { readonly start: ISODate; readonly end: ISODate } {
  return {
    start: `${first}-01`,
    end: endOfMonth(`${addMonthsTo(first, count - 1)}-01`),
  };
}

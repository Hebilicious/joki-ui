// Serializable date matchers and ISO month helpers shared across Calendar, DateInput, and DatePicker.
//
// Ported from Vercel's ui-sdk calendar model (https://github.com/vercel-labs/ui,
// packages/core/src/components/calendar/calendar-model.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0).

import { addMonths, isISODate, weekday, type ISODate } from "./plain-date.js";

export type ISOMonth = string;

export type DateMatcher =
  | ISODate
  | { readonly from: ISODate; readonly to: ISODate }
  | { readonly weekday: readonly number[] }
  | { readonly before: ISODate }
  | { readonly after: ISODate }
  | ((date: ISODate) => boolean);

export type DateMatchers = DateMatcher | readonly DateMatcher[];

function matchesOne(date: ISODate, matcher: DateMatcher): boolean {
  if (typeof matcher === "string") return date === matcher;
  if (typeof matcher === "function") return matcher(date);
  if ("from" in matcher) return date >= matcher.from && date <= matcher.to;
  if ("weekday" in matcher) return matcher.weekday.includes(weekday(date));
  if ("before" in matcher) return date < matcher.before;
  return date > matcher.after;
}

export function matchesDate(
  date: ISODate,
  matchers: DateMatchers | null | undefined,
): boolean {
  if (!matchers) return false;
  const list: readonly DateMatcher[] = Array.isArray(matchers)
    ? matchers
    : [matchers as DateMatcher];
  return list.some((matcher) => matchesOne(date, matcher));
}

export function monthOf(date: ISODate): ISOMonth {
  return date.slice(0, 7);
}

export function addMonthsTo(month: ISOMonth, months: number): ISOMonth {
  return monthOf(addMonths(`${month}-01`, months));
}

export function isISOMonth(value: unknown): value is ISOMonth {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value) && isISODate(`${value}-01`);
}

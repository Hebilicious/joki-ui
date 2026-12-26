// Cached UTC Intl.DateTimeFormat helpers for calendar dates, ranges, month/weekday names, and today.
//
// Ported from Vercel's ui-sdk date foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/date/format.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0).

import { dateParts, type ISODate } from "./plain-date.js";

const GREGORIAN_MONTH_CALENDARS = /* @__PURE__ */ new Set([
  "gregory",
  "iso8601",
  "buddhist",
  "japanese",
  "roc",
]);

const formatters = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>();
const todayFormatters = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>();

const LONG_DATE: Intl.DateTimeFormatOptions = {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
};

const MEDIUM_DATE: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
};

const THIN_SPACES = /[\u2009\u202F]/g;

export function dateFormatter(
  locale?: string,
  options: Intl.DateTimeFormatOptions = {},
): Intl.DateTimeFormat {
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    if (!GREGORIAN_MONTH_CALENDARS.has(formatter.resolvedOptions().calendar)) {
      formatter = new Intl.DateTimeFormat(locale, {
        ...options,
        calendar: "gregory",
        timeZone: "UTC",
      });
    }
    formatters.set(key, formatter);
  }
  return formatter;
}

function utc(date: ISODate): Date {
  const parts = dateParts(date);
  if (!parts) {
    throw new RangeError(`"${date}" is not an ISO date (YYYY-MM-DD).`);
  }
  const time = new Date(0);
  time.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  return time;
}

export function formatDate(
  date: ISODate,
  locale?: string,
  options: Intl.DateTimeFormatOptions = LONG_DATE,
): string {
  return dateFormatter(locale, options).format(utc(date));
}

export function formatDateRange(
  start: ISODate,
  end: ISODate,
  locale?: string,
  options: Intl.DateTimeFormatOptions = MEDIUM_DATE,
): string {
  return dateFormatter(locale, options)
    .formatRange(utc(start), utc(end))
    .replace(THIN_SPACES, " ");
}

export function formatDateToParts(
  date: ISODate,
  locale?: string,
  options: Intl.DateTimeFormatOptions = LONG_DATE,
): Intl.DateTimeFormatPart[] {
  return dateFormatter(locale, options).formatToParts(utc(date));
}

export function monthNames(
  locale?: string,
  width: "long" | "short" | "narrow" = "long",
): string[] {
  const formatter = dateFormatter(locale, { month: width });
  return Array.from({ length: 12 }, (_, index) => formatter.format(Date.UTC(2026, index, 1)));
}

export function weekdayNames(
  locale?: string,
  width: "long" | "short" | "narrow" = "short",
  weekStartsOn = 0,
): string[] {
  const formatter = dateFormatter(locale, { weekday: width });
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(Date.UTC(2026, 0, 4 + ((weekStartsOn + index) % 7))),
  );
}

function todayFormatter(timeZone: string | undefined): Intl.DateTimeFormat {
  const key = timeZone ?? "";
  let formatter = todayFormatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    todayFormatters.set(key, formatter);
  }
  return formatter;
}

export function todayDate(timeZone?: string): ISODate {
  const parts = todayFormatter(timeZone).formatToParts(Date.now());
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${read("year").padStart(4, "0")}-${read("month")}-${read("day")}`;
}

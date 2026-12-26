// Pure ISO 8601 date math (YYYY-MM-DD) using Howard Hinnant's civil-from-days proleptic Gregorian
// algorithms, with zero runtime dependencies and no Date midnight timezone drift.
//
// Ported from Vercel's ui-sdk date foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/date/plain-date.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0).

export type ISODate = string;

export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function toDays(year: number, month: number, day: number): number {
  const shifted = month <= 2 ? year - 1 : year;
  const era = Math.floor(shifted / 400);
  const yearOfEra = shifted - era * 400;
  const dayOfYear = Math.floor((153 * ((month + 9) % 12) + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

function fromDayNumber(days: number): DateParts {
  const shifted = days + 719468;
  const era = Math.floor(shifted / 146097);
  const dayOfEra = shifted - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36524) -
      Math.floor(dayOfEra / 146096)) /
      365,
  );
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const shiftedMonth = Math.floor((5 * dayOfYear + 2) / 153);
  const month = shiftedMonth < 10 ? shiftedMonth + 3 : shiftedMonth - 9;
  const day = dayOfYear - Math.floor((153 * shiftedMonth + 2) / 5) + 1;
  return { year: yearOfEra + era * 400 + (month <= 2 ? 1 : 0), month, day };
}

const FIRST_DAY = /* @__PURE__ */ toDays(1, 1, 1);
const LAST_DAY = /* @__PURE__ */ toDays(9999, 12, 31);

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function daysInMonth(year: number, month: number): number {
  return month === 2 && isLeapYear(year) ? 29 : (MONTH_LENGTHS[month - 1] ?? 0);
}

function isRealDate({ year, month, day }: DateParts): boolean {
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    year >= 1 &&
    year <= 9999 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

function formatParts({ year, month, day }: DateParts): ISODate {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function fromDays(days: number): ISODate {
  return formatParts(fromDayNumber(days));
}

function clampDays(days: number): number {
  return Math.min(Math.max(days, FIRST_DAY), LAST_DAY);
}

export function dateParts(date: ISODate | null | undefined): DateParts | undefined {
  const match = date ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null;
  if (!match) return undefined;
  const parts: DateParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  return isRealDate(parts) ? parts : undefined;
}

export function isISODate(value: unknown): value is ISODate {
  return typeof value === "string" && dateParts(value) !== undefined;
}

export function isoDate(year: number, month: number, day: number): ISODate | undefined {
  const parts: DateParts = { year, month, day };
  return isRealDate(parts) ? formatParts(parts) : undefined;
}

export function toISODate(value: ISODate | Date | DateParts | null | undefined): ISODate | undefined {
  if (value == null) return undefined;
  if (typeof value === "string") return isISODate(value) ? value : undefined;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? undefined
      : isoDate(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  return isoDate(value.year, value.month, value.day);
}

function partsOf(date: ISODate): DateParts {
  const parts = dateParts(date);
  if (!parts) {
    throw new RangeError(`"${date}" is not an ISO date (YYYY-MM-DD).`);
  }
  return parts;
}

function daysOf(date: ISODate): number {
  const { year, month, day } = partsOf(date);
  return toDays(year, month, day);
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromDays(clampDays(daysOf(date) + days));
}

export function addMonths(date: ISODate, months: number): ISODate {
  const { year, month, day } = partsOf(date);
  const index = year * 12 + month - 1 + months;
  const nextYear = Math.floor(index / 12);
  if (nextYear < 1) return fromDays(FIRST_DAY);
  if (nextYear > 9999) return fromDays(LAST_DAY);
  const nextMonth = index - nextYear * 12 + 1;
  return formatParts({
    year: nextYear,
    month: nextMonth,
    day: Math.min(day, daysInMonth(nextYear, nextMonth)),
  });
}

export function addYears(date: ISODate, years: number): ISODate {
  return addMonths(date, years * 12);
}

export function daysBetween(from: ISODate, to: ISODate): number {
  return daysOf(to) - daysOf(from);
}

export function weekday(date: ISODate): number {
  return (((daysOf(date) + 4) % 7) + 7) % 7;
}

export function startOfWeek(date: ISODate, weekStartsOn = 0): ISODate {
  return addDays(date, -((weekday(date) - weekStartsOn + 7) % 7));
}

export function endOfWeek(date: ISODate, weekStartsOn = 0): ISODate {
  return addDays(startOfWeek(date, weekStartsOn), 6);
}

export function startOfMonth(date: ISODate): ISODate {
  return `${date.slice(0, 8)}01`;
}

export function endOfMonth(date: ISODate): ISODate {
  const { year, month } = partsOf(date);
  return formatParts({ year, month, day: daysInMonth(year, month) });
}

export function isSameMonth(a: ISODate, b: ISODate): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

export function clampDate(date: ISODate, min?: ISODate | null, max?: ISODate | null): ISODate {
  if (min && date < min) return min;
  if (max && date > max) return max;
  return date;
}

export interface MonthGridOptions {
  readonly weekStartsOn?: number | undefined;
  readonly fixedWeeks?: boolean | undefined;
}

export function monthGrid(month: ISODate, options: MonthGridOptions = {}): ISODate[][] {
  const first = startOfMonth(month);
  const start = daysOf(startOfWeek(first, options.weekStartsOn ?? 0));
  const end = daysOf(endOfMonth(first));
  const count = options.fixedWeeks === false ? Math.ceil((end - start + 1) / 7) : 6;
  const weeks: ISODate[][] = [];
  for (let row = 0; row < count; row++) {
    const week: ISODate[] = [];
    for (let column = 0; column < 7; column++) {
      week.push(fromDays(clampDays(start + row * 7 + column)));
    }
    weeks.push(week);
  }
  return weeks;
}

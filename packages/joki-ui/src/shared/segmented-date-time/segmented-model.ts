// Pure segmented date and time model shared by JokiDateInput and JokiTimeInput: locale segment
// layout, localized spinbutton names, bounds, digit/period typing, wrapping steps, and ISO codecs.
//
// Ported from Vercel's ui-sdk date-input model (https://github.com/vercel-labs/ui,
// packages/core/src/components/date-input/date-input-model.ts, commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).

import { daysInMonth, isoDate, matchesDate, type DateMatchers, type ISODate } from "../date/index.js";

export type DateInputSegmentType =
  | "year"
  | "month"
  | "day"
  | "hour"
  | "minute"
  | "second"
  | "dayPeriod"
  | "literal";

export type EditableSegmentType = Exclude<DateInputSegmentType, "literal">;

export type DateInputGranularity = "day" | "hour" | "minute" | "second";

export type TimeInputGranularity = "hour" | "minute" | "second";

export type HourCycle = 12 | 24;

export type SegmentedKind = "date" | "time";

export type SegmentedDataState = "empty" | "partial" | "filled";

export type SegmentedProblem = "rangeUnderflow" | "rangeOverflow" | "unavailable";

export interface DateInputSegmentData {
  readonly key: string;
  readonly type: DateInputSegmentType;
  readonly text: string;
  readonly value: number | null;
  readonly min: number;
  readonly max: number;
  readonly empty: boolean;
  readonly editable: boolean;
  readonly label: string;
}

export type SegmentedFields = Readonly<Record<EditableSegmentType, number | null>>;

export interface SegmentedBuffer {
  readonly type: EditableSegmentType;
  readonly text: string;
}

export interface SegmentedFormat {
  readonly kind: SegmentedKind;
  readonly granularity: DateInputGranularity;
  readonly hourCycle: HourCycle;
  readonly locale: string;
}

export interface SegmentedBounds {
  readonly min: string | null;
  readonly max: string | null;
  readonly unavailable: DateMatchers | null;
}

interface LayoutItem {
  readonly type: DateInputSegmentType;
  readonly text: string;
}

interface ParsedParts {
  readonly date?: { readonly year: number; readonly month: number; readonly day: number } | undefined;
  readonly hour?: number | undefined;
  readonly minute?: number | undefined;
  readonly second?: number | undefined;
}

const BIDI_MARKS = /[\u200E\u200F\u061C]/g;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;

const EDITABLE_SET: ReadonlySet<string> = /* @__PURE__ */ new Set<EditableSegmentType>([
  "year",
  "month",
  "day",
  "hour",
  "minute",
  "second",
  "dayPeriod",
]);

const ENGLISH_NAMES: Readonly<Record<EditableSegmentType, string>> = {
  year: "year",
  month: "month",
  day: "day",
  hour: "hour",
  minute: "minute",
  second: "second",
  dayPeriod: "AM/PM",
};

const PAGE_STEPS: Readonly<Record<EditableSegmentType, number>> = {
  year: 5,
  month: 3,
  day: 7,
  hour: 3,
  minute: 15,
  second: 15,
  dayPeriod: 1,
};

const hourCycles = /* @__PURE__ */ new Map<string, HourCycle>();
const layouts = /* @__PURE__ */ new Map<string, readonly LayoutItem[]>();
const periodNames = /* @__PURE__ */ new Map<string, readonly [string, string]>();
const fieldNames = /* @__PURE__ */ new Map<string, string>();

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

function isEditableType(value: string): value is EditableSegmentType {
  return EDITABLE_SET.has(value);
}

export function emptyFields(): SegmentedFields {
  return {
    year: null,
    month: null,
    day: null,
    hour: null,
    minute: null,
    second: null,
    dayPeriod: null,
  };
}

export function typesOf(format: Omit<SegmentedFormat, "locale">): readonly EditableSegmentType[] {
  const unit: DateInputGranularity =
    format.kind === "time" && format.granularity === "day" ? "minute" : format.granularity;
  const types: EditableSegmentType[] = format.kind === "date" ? ["year", "month", "day"] : [];
  if (unit === "day") return types;
  types.push("hour");
  if (unit !== "hour") types.push("minute");
  if (unit === "second") types.push("second");
  if (format.hourCycle === 12) types.push("dayPeriod");
  return types;
}

export function hourCycleOf(locale: string): HourCycle {
  let cycle = hourCycles.get(locale);
  if (cycle === undefined) {
    const resolved = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
    cycle = resolved === "h11" || resolved === "h12" ? 12 : 24;
    hourCycles.set(locale, cycle);
  }
  return cycle;
}

export function layoutOf(format: SegmentedFormat): readonly LayoutItem[] {
  const key = `${format.kind}|${format.granularity}|${format.hourCycle}|${format.locale}`;
  let layout = layouts.get(key);
  if (layout !== undefined) return layout;

  const types = typesOf(format);
  const has = (type: EditableSegmentType) => types.includes(type);
  const formatter = new Intl.DateTimeFormat(format.locale, {
    timeZone: "UTC",
    calendar: "gregory",
    numberingSystem: "latn",
    ...(has("year") ? { year: "numeric", month: "2-digit", day: "2-digit" } : {}),
    ...(has("hour") ? { hour: "2-digit", hourCycle: format.hourCycle === 12 ? "h12" : "h23" } : {}),
    ...(has("minute") ? { minute: "2-digit" } : {}),
    ...(has("second") ? { second: "2-digit" } : {}),
  });

  const items: { type: DateInputSegmentType; text: string }[] = [];
  for (const part of formatter.formatToParts(Date.UTC(2001, 1, 3, 16, 5, 6))) {
    if (part.type === "literal") {
      // Normalize whitespace (e.g. U+202F narrow no-break space before AM/PM) for SSR/browser parity.
      const text = part.value.replace(BIDI_MARKS, "").replace(/\s/g, " ");
      const last = items[items.length - 1];
      if (last?.type === "literal") {
        last.text += text;
      } else if (text.length > 0) {
        items.push({ type: "literal", text });
      }
    } else if (isEditableType(part.type) && has(part.type)) {
      items.push({ type: part.type, text: "" });
    }
  }
  while (items[0]?.type === "literal") items.shift();
  while (items[items.length - 1]?.type === "literal") items.pop();

  layout = items;
  layouts.set(key, layout);
  return layout;
}

export function dayPeriodsOf(locale: string): readonly [string, string] {
  let names = periodNames.get(locale);
  if (names === undefined) {
    const formatter = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      hourCycle: "h12",
      timeZone: "UTC",
    });
    const read = (hour: number) =>
      formatter.formatToParts(Date.UTC(2001, 0, 1, hour)).find((part) => part.type === "dayPeriod")
        ?.value;
    names = [read(0) ?? "AM", read(12) ?? "PM"];
    periodNames.set(locale, names);
  }
  return names;
}

export function labelOf(type: EditableSegmentType, locale: string): string {
  const key = `${locale}|${type}`;
  let name = fieldNames.get(key);
  if (name === undefined) {
    try {
      name = new Intl.DisplayNames(locale, { type: "dateTimeField" }).of(type) ?? ENGLISH_NAMES[type];
    } catch {
      name = ENGLISH_NAMES[type];
    }
    fieldNames.set(key, name);
  }
  return name;
}

export function boundsOf(
  type: EditableSegmentType,
  fields: SegmentedFields,
  hourCycle: HourCycle,
): readonly [number, number] {
  switch (type) {
    case "year":
      return [1, 9999];
    case "month":
      return [1, 12];
    case "day":
      return [1, fields.month === null ? 31 : daysInMonth(fields.year ?? 2000, fields.month)];
    case "hour":
      return hourCycle === 12 ? [1, 12] : [0, 23];
    case "dayPeriod":
      return [0, 1];
    case "minute":
    case "second":
      return [0, 59];
    default: {
      const _exhaustive: never = type;
      return _exhaustive;
    }
  }
}

function digitsOf(type: EditableSegmentType): number {
  return type === "year" ? 4 : 2;
}

export function clampDay(fields: SegmentedFields): SegmentedFields {
  if (fields.day === null || fields.month === null) return fields;
  const last = daysInMonth(fields.year ?? 2000, fields.month);
  return fields.day > last ? { ...fields, day: last } : fields;
}

function textOf(type: EditableSegmentType, value: number | null, locale: string): string {
  if (value === null) return "";
  if (type === "dayPeriod") return dayPeriodsOf(locale)[value === 1 ? 1 : 0];
  return pad(value, digitsOf(type));
}

export function segmentsOf(
  format: SegmentedFormat,
  fields: SegmentedFields,
  buffer: SegmentedBuffer | null,
): readonly DateInputSegmentData[] {
  let literals = 0;
  return layoutOf(format).map(({ type, text }) => {
    if (type === "literal") {
      return {
        key: `literal-${literals++}`,
        type,
        text,
        value: null,
        min: 0,
        max: 0,
        empty: false,
        editable: false,
        label: "",
      };
    }
    const value = fields[type];
    const boundFields =
      type === "day" && buffer?.type === "year" ? { ...fields, year: null } : fields;
    const [min, max] = boundsOf(type, boundFields, format.hourCycle);
    const typing = buffer?.type === type ? buffer.text : null;
    return {
      key: type,
      type,
      text: typing ?? textOf(type, value, format.locale),
      value,
      min,
      max,
      empty: value === null && typing === null,
      editable: true,
      label: labelOf(type, format.locale),
    };
  });
}

export interface TypeDigitResult {
  readonly fields: SegmentedFields;
  readonly buffer: SegmentedBuffer | null;
  readonly done: boolean;
}

export function typeDigit(
  fields: SegmentedFields,
  buffer: SegmentedBuffer | null,
  type: EditableSegmentType,
  digit: string,
  hourCycle: HourCycle,
): TypeDigitResult {
  const [min, max] = boundsOf(type, fields, hourCycle);
  const digits = digitsOf(type);
  let text = buffer?.type === type ? buffer.text + digit : digit;
  if (text.length > digits || Number(text) > max) {
    text = digit;
  }
  const num = Number(text);
  const done = text.length >= digits || num * 10 > max;
  const value = num >= min && num <= max ? num : null;
  const next: SegmentedFields = { ...fields, [type]: value };
  const preserveDayWhileTypingYear = type === "year" && !done;
  return {
    fields: preserveDayWhileTypingYear ? next : clampDay(next),
    buffer: done ? null : { type, text },
    done,
  };
}

export function typePeriod(
  fields: SegmentedFields,
  letter: string,
  locale: string,
): SegmentedFields | undefined {
  const lower = letter.toLowerCase();
  const names = dayPeriodsOf(locale);
  const index = names.findIndex((name, at) =>
    [name, at === 1 ? "pm" : "am"].some((candidate) => candidate.toLowerCase().startsWith(lower)),
  );
  return index === -1 ? undefined : { ...fields, dayPeriod: index };
}

export function stepField(
  fields: SegmentedFields,
  type: EditableSegmentType,
  delta: number,
  hourCycle: HourCycle,
  start: number,
): SegmentedFields {
  const [min, max] = boundsOf(type, fields, hourCycle);
  const current = fields[type];
  const span = max - min + 1;
  const value =
    current === null ? start : min + ((((current - min + delta) % span) + span) % span);
  return clampDay({ ...fields, [type]: value });
}

export function stepToEnd(
  fields: SegmentedFields,
  type: EditableSegmentType,
  end: "min" | "max",
  hourCycle: HourCycle,
): SegmentedFields {
  const [min, max] = boundsOf(type, fields, hourCycle);
  return clampDay({ ...fields, [type]: end === "min" ? min : max });
}

export function pageStepOf(type: EditableSegmentType): number {
  return PAGE_STEPS[type];
}

export function valueOf(
  fields: SegmentedFields,
  format: Omit<SegmentedFormat, "locale">,
): string | null {
  const types = typesOf(format);
  if (types.some((type) => fields[type] === null)) return null;

  let date = "";
  if (format.kind === "date") {
    const year = fields.year;
    const month = fields.month;
    const day = fields.day;
    if (year === null || month === null || day === null) return null;
    date = isoDate(year, month, day) ?? "";
    if (!date) return null;
    if (!types.includes("hour")) return date;
  }

  const rawHour = fields.hour;
  if (rawHour === null) return null;
  const hour =
    format.hourCycle === 12 ? (rawHour % 12) + (fields.dayPeriod === 1 ? 12 : 0) : rawHour;
  let time = `${pad(hour, 2)}:${pad(fields.minute ?? 0, 2)}`;
  if (types.includes("second")) {
    const second = fields.second;
    if (second === null) return null;
    time += `:${pad(second, 2)}`;
  }
  return format.kind === "date" ? `${date}T${time}` : time;
}

function partsOf(value: unknown): ParsedParts | undefined {
  if (typeof value !== "string") return undefined;
  const [datePart, timePart] = value.includes("T")
    ? value.split("T", 2)
    : TIME_PATTERN.test(value)
      ? ["", value]
      : [value, ""];

  let date: { readonly year: number; readonly month: number; readonly day: number } | undefined;
  if (datePart) {
    const match = DATE_PATTERN.exec(datePart);
    if (match === null) return undefined;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (isoDate(year, month, day) === undefined) return undefined;
    date = { year, month, day };
  }

  let hour: number | undefined;
  let minute: number | undefined;
  let second: number | undefined;
  if (timePart) {
    const match = TIME_PATTERN.exec(timePart);
    if (match === null) return undefined;
    const parsedHour = Number(match[1]);
    const parsedMinute = Number(match[2]);
    const parsedSecond = Number(match[3] ?? 0);
    if (parsedHour > 23 || parsedMinute > 59 || parsedSecond > 59) return undefined;
    hour = parsedHour;
    minute = parsedMinute;
    second = parsedSecond;
  }

  return date !== undefined || hour !== undefined ? { date, hour, minute, second } : undefined;
}

export function fieldsOf(
  value: string | null,
  format: Omit<SegmentedFormat, "locale">,
): SegmentedFields {
  const parts = partsOf(value);
  if (parts === undefined) return emptyFields();

  const types = typesOf(format);
  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;
  let hour: number | null = null;
  let minute: number | null = null;
  let second: number | null = null;
  let dayPeriod: number | null = null;

  if (format.kind === "date") {
    if (parts.date === undefined) return emptyFields();
    year = parts.date.year;
    month = parts.date.month;
    day = parts.date.day;
  }

  if (types.includes("hour")) {
    let rawHour = parts.hour;
    let rawMinute = parts.minute;
    let rawSecond = parts.second;
    if (rawHour === undefined) {
      if (format.kind === "time") return emptyFields();
      rawHour = 0;
      rawMinute = 0;
      rawSecond = 0;
    }
    hour = format.hourCycle === 12 ? rawHour % 12 || 12 : rawHour;
    if (format.hourCycle === 12) {
      dayPeriod = rawHour >= 12 ? 1 : 0;
    }
    if (types.includes("minute")) minute = rawMinute ?? 0;
    if (types.includes("second")) second = rawSecond ?? 0;
  }

  return { year, month, day, hour, minute, second, dayPeriod };
}

export function normalizeValue(
  value: unknown,
  format: Omit<SegmentedFormat, "locale">,
): string | null {
  return valueOf(fieldsOf(typeof value === "string" ? value : null, format), format);
}

export function normalizeBound(
  bound: string | undefined,
  format: Omit<SegmentedFormat, "locale">,
): string | null {
  if (typeof bound !== "string") return null;
  const dateAlone = format.kind === "date" && DATE_PATTERN.test(bound);
  return normalizeValue(bound, {
    ...format,
    granularity: dateAlone ? "day" : "second",
  });
}

function sortKey(parts: ParsedParts): string {
  const time =
    parts.hour === undefined
      ? ""
      : `${pad(parts.hour, 2)}:${pad(parts.minute ?? 0, 2)}:${pad(parts.second ?? 0, 2)}`;
  if (parts.date === undefined) return time;
  const { year, month, day } = parts.date;
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}${time ? `T${time}` : ""}`;
}

export function compareTo(value: string, bound: string): -1 | 0 | 1 {
  const a = partsOf(value);
  const b = partsOf(bound);
  if (a === undefined || b === undefined) return 0;
  let left = sortKey(a);
  let right = sortKey(b);
  if (a.date !== undefined && b.date !== undefined && (b.hour === undefined || a.hour === undefined)) {
    left = left.slice(0, 10);
    right = right.slice(0, 10);
  }
  return left < right ? -1 : left > right ? 1 : 0;
}

export function dateOf(value: string): ISODate | undefined {
  const candidate = value.slice(0, 10);
  return DATE_PATTERN.test(candidate) ? candidate : undefined;
}

export function isPartialFields(
  value: string | null,
  fields: SegmentedFields,
  format: Omit<SegmentedFormat, "locale">,
  buffer: SegmentedBuffer | null = null,
): boolean {
  if (value !== null) return false;
  return typesOf(format).some((type) => fields[type] !== null || buffer?.type === type);
}

export function problemOf(
  value: string | null,
  bounds: SegmentedBounds,
): SegmentedProblem | undefined {
  if (value === null) return undefined;
  if (bounds.min !== null && compareTo(value, bounds.min) < 0) return "rangeUnderflow";
  if (bounds.max !== null && compareTo(value, bounds.max) > 0) return "rangeOverflow";
  const date = dateOf(value);
  if (date !== undefined && matchesDate(date, bounds.unavailable)) return "unavailable";
  return undefined;
}

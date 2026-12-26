// Locale-aware date pattern extraction and human-typed date parsing backed by Intl.
//
// Ported from Vercel's ui-sdk date foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/date/parse.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0).

import { dateFormatter, monthNames, weekdayNames } from "./format.js";
import { dateParts, isoDate, type ISODate } from "./plain-date.js";

export type DateField = "year" | "month" | "day";

export interface DatePattern {
  readonly fields: readonly DateField[];
  readonly separator: string;
  readonly placeholder: string;
  readonly example: string;
}

const DIRECTION_MARKS = /[\u200E\u200F\u061C]/g;

const FIELD_LETTERS: Readonly<Record<DateField, string>> = {
  year: "Y",
  month: "M",
  day: "D",
};

const NUMERIC_DATE: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
};

const patterns = /* @__PURE__ */ new Map<string, DatePattern>();
const yearOffsets = /* @__PURE__ */ new Map<string, number>();
const fieldOrders = /* @__PURE__ */ new Map<string, { readonly named: readonly DateField[]; readonly short: DatePattern }>();
const monthLookups = /* @__PURE__ */ new Map<
  string,
  { readonly lookup: ReadonlyMap<string, number>; readonly spaced: readonly (readonly [string, number])[] }
>();
const patternWords = /* @__PURE__ */ new Map<string, ReadonlySet<string>>();
const digitMaps = /* @__PURE__ */ new Map<string, ReadonlyMap<string, string>>();

function fieldNames(locale: string | undefined): Readonly<Record<DateField, string>> {
  try {
    const names = new Intl.DisplayNames(locale, { type: "dateTimeField" });
    const letter = (field: DateField) => {
      const first = names.of(field)?.[0]?.toLocaleUpperCase(locale);
      return first !== undefined && first !== first.toLocaleLowerCase(locale)
        ? first
        : FIELD_LETTERS[field];
    };
    return { year: letter("year"), month: letter("month"), day: letter("day") };
  } catch {
    return FIELD_LETTERS;
  }
}

function readPattern(locale: string | undefined): DatePattern {
  const year = new Date().getFullYear();
  const parts = dateFormatter(locale, NUMERIC_DATE).formatToParts(Date.UTC(year, 11, 31));
  const names = fieldNames(locale);
  const fields: DateField[] = [];
  let separator = "";
  let placeholder = "";
  for (const part of parts) {
    const value = part.value.replace(DIRECTION_MARKS, "");
    if (part.type === "year" || part.type === "month" || part.type === "day") {
      fields.push(part.type);
      placeholder += names[part.type].repeat(part.type === "year" ? 4 : 2);
    } else {
      if (fields.length === 1 && !separator) {
        separator = value;
      }
      placeholder += value;
    }
  }
  const example = parts.map((part) => part.value.replace(DIRECTION_MARKS, "")).join("");
  return { fields, separator, placeholder, example };
}

export function datePattern(locale?: string): DatePattern {
  const key = locale ?? "";
  let pattern = patterns.get(key);
  if (pattern === undefined) {
    pattern = readPattern(locale);
    patterns.set(key, pattern);
  }
  return pattern;
}

function toLatinDigits(text: string, locale: string | undefined): string {
  const key = locale ?? "";
  let digits = digitMaps.get(key);
  if (digits === undefined) {
    const native = new Intl.NumberFormat(locale, { useGrouping: false }).format(9876543210);
    digits = new Map([...native].map((digit, index) => [digit, String(9 - index)]));
    digitMaps.set(key, digits);
  }
  const latin = digits;
  return text.replace(/\p{Nd}/gu, (digit) => latin.get(digit) ?? digit.normalize("NFKC"));
}

function readYearOffset(locale: string | undefined): number {
  const formatter = dateFormatter(locale, NUMERIC_DATE);
  const parts = formatter.formatToParts(Date.UTC(2026, 11, 31));
  const year = Number(
    toLatinDigits(parts.find((part) => part.type === "year")?.value ?? "", locale),
  );
  if (!year || formatter.resolvedOptions().calendar === "japanese") return 0;
  return year - 2026;
}

function yearOffset(locale: string | undefined): number {
  const key = locale ?? "";
  let offset = yearOffsets.get(key);
  if (offset === undefined) {
    offset = readYearOffset(locale);
    yearOffsets.set(key, offset);
  }
  return offset;
}

function fullYear(text: string, referenceYear: number): number {
  const year = Number(text);
  if (text.length > 2) return year;
  const century = Math.floor((referenceYear + 20) / 100) * 100;
  return century + year > referenceYear + 20 ? century - 100 + year : century + year;
}

function dateOf(
  values: Partial<Record<DateField, string>>,
  locale: string | undefined,
  referenceYear: number,
): ISODate | undefined {
  const offset = yearOffset(locale);
  const year =
    values.year === undefined
      ? referenceYear
      : fullYear(values.year, referenceYear + offset) - offset;
  return isoDate(year, Number(values.month), Number(values.day));
}

function fieldOrdersOf(locale: string | undefined) {
  const key = locale ?? "";
  let orders = fieldOrders.get(key);
  if (orders === undefined) {
    const fieldsOf = (options: Intl.DateTimeFormatOptions) =>
      dateFormatter(locale, options)
        .formatToParts(Date.UTC(2026, 9, 16))
        .filter((part): part is Intl.DateTimeFormatPart & { type: DateField } =>
          ["year", "month", "day"].includes(part.type),
        );
    const shortParts = dateFormatter(locale, { dateStyle: "short" }).formatToParts(
      Date.UTC(2026, 9, 16),
    );
    const firstField = shortParts.findIndex((part) =>
      ["year", "month", "day"].includes(part.type),
    );
    orders = {
      named: fieldsOf({ year: "numeric", month: "long", day: "numeric" }).map((part) => part.type),
      short: {
        ...datePattern(locale),
        fields: fieldsOf({ dateStyle: "short" }).map((part) => part.type),
        separator: shortParts[firstField + 1]?.value.replace(DIRECTION_MARKS, "").trim() ?? "",
      },
    };
    fieldOrders.set(key, orders);
  }
  return orders;
}

function wordIndex(text: string, name: string): number {
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
    const after = text[at + name.length] ?? "";
    const before = text[at - 1] ?? "";
    if (!/[\p{L}\p{M}\p{N}]/u.test(after) && !/[\p{L}\p{M}]/u.test(before)) {
      return at;
    }
  }
  return -1;
}

function monthLookup(locale: string | undefined): Map<string, number> {
  const lookup = new Map<string, number>();
  const add = (name: string, month: number) =>
    lookup.set(name.toLocaleLowerCase(locale).replace(/\.$/, ""), month);
  for (const width of ["long", "short"] as const) {
    monthNames(locale, width).forEach((name, index) => add(name, index + 1));
    const inDate = dateFormatter(locale, { day: "numeric", month: width });
    for (let index = 0; index < 12; index++) {
      const name = inDate
        .formatToParts(Date.UTC(2026, index, 16))
        .find((part) => part.type === "month");
      if (name) add(name.value, index + 1);
    }
  }
  return lookup;
}

function months(locale: string | undefined) {
  const key = locale ?? "";
  let found = monthLookups.get(key);
  if (found === undefined) {
    const lookup = monthLookup(locale);
    const spaced = [...lookup]
      .filter(([name]) => /\p{L}/u.test(name) && /[^\p{L}\p{M}]/u.test(name))
      .sort(([a], [b]) => b.length - a.length);
    found = { lookup, spaced };
    monthLookups.set(key, found);
  }
  return found;
}

function isPatternWord(word: string, locale: string | undefined): boolean {
  const key = locale ?? "";
  let words = patternWords.get(key);
  if (words === undefined) {
    const next = new Set<string>();
    for (const options of [
      { dateStyle: "short" },
      { dateStyle: "medium" },
      { dateStyle: "long" },
      { dateStyle: "full" },
    ] as const) {
      for (const part of dateFormatter(locale, options).formatToParts(Date.UTC(2026, 9, 16))) {
        if (part.type === "literal") {
          for (const literal of part.value
            .toLocaleLowerCase(locale)
            .match(/[\p{L}\p{M}]+/gu) ?? []) {
            next.add(literal);
          }
        }
      }
    }
    for (const width of ["long", "short"] as const) {
      for (const name of weekdayNames(locale, width)) {
        next.add(name.toLocaleLowerCase(locale).replace(/\.$/, ""));
      }
    }
    words = next;
    patternWords.set(key, words);
  }
  return words.has(word);
}

function monthFromName(word: string, locale: string | undefined): number | undefined {
  const { lookup } = months(locale);
  const exact = lookup.get(word);
  if (exact !== undefined) return exact;
  for (let index = 1; index < word.length - 2; index++) {
    const month = lookup.get(word.slice(index));
    if (month !== undefined && isPatternWord(word.slice(0, index), locale)) {
      return month;
    }
  }
  if (word.length < 3) return undefined;
  let found: number | undefined;
  for (const [name, month] of lookup) {
    if (name.startsWith(word)) {
      if (found !== undefined && found !== month) return undefined;
      found = month;
    }
  }
  return found;
}

export interface ParseDateOptions {
  readonly referenceDate?: ISODate | undefined;
}

export function parseDate(
  text: string,
  locale?: string,
  options: ParseDateOptions = {},
): ISODate | undefined {
  const normalized = toLatinDigits(text.replace(DIRECTION_MARKS, "").trim(), locale);
  if (!normalized) return undefined;
  const { fields, separator } = datePattern(locale);
  if (
    !(separator === "-" && fields[0] === "year" && fields[1] !== "month") &&
    dateParts(normalized)
  ) {
    return normalized;
  }
  const referenceYear =
    Number((options.referenceDate ?? "").slice(0, 4)) || new Date().getFullYear();

  let namedMonth: number | undefined;
  let words = normalized.toLocaleLowerCase(locale);
  for (const [name, month] of months(locale).spaced) {
    const at = wordIndex(words, name);
    if (at >= 0) {
      namedMonth = month;
      words = `${words.slice(0, at)} ${words.slice(at + name.length)}`;
      break;
    }
  }
  const numbers: string[] = [];
  for (const token of words.match(/\p{N}+|[\p{L}\p{M}]+/gu) ?? []) {
    if (/^\d+$/.test(token)) {
      numbers.push(token);
      continue;
    }
    const month = monthFromName(token, locale);
    if (month !== undefined && namedMonth === undefined) {
      namedMonth = month;
    } else if (!isPatternWord(token, locale)) {
      return undefined;
    }
  }

  const values: Partial<Record<DateField, string>> = {};
  if (namedMonth !== undefined) {
    if (numbers.length > 2 || numbers.length === 0) return undefined;
    const orders: readonly (readonly DateField[])[] =
      numbers.length === 1 ? [["day"]] : [fieldOrdersOf(locale).named, fields];
    for (const order of orders) {
      const named: Partial<Record<DateField, string>> = { month: String(namedMonth) };
      order
        .filter((field) => field !== "month")
        .forEach((field, index) => {
          const num = numbers[index];
          if (num !== undefined) named[field] = num;
        });
      const date = dateOf(named, locale, referenceYear);
      if (date !== undefined) return date;
    }
    return undefined;
  }

  if (numbers.length === 1) {
    const digits = numbers[0];
    if (digits === undefined || (digits.length !== 8 && digits.length !== 6)) return undefined;
    const yearLength = digits.length - 4;
    let offset = 0;
    for (const field of fields) {
      const length = field === "year" ? yearLength : 2;
      values[field] = digits.slice(offset, offset + length);
      offset += length;
    }
  } else if (numbers.length === 2 || numbers.length === 3) {
    const short = fieldOrdersOf(locale).short;
    const typed = normalized.match(/\d(\D+)\d/)?.[1]?.trim();
    const all =
      typed === short.separator && short.separator !== separator.trim() ? short.fields : fields;
    const order = numbers.length === 3 ? all : all.filter((field) => field !== "year");
    order.forEach((field, index) => {
      const num = numbers[index];
      if (num !== undefined) values[field] = num;
    });
  } else {
    return undefined;
  }

  return dateOf(values, locale, referenceYear);
}

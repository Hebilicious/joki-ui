// Locale-aware Intl.NumberFormat formatting and parsing for JokiNumberInput.
//
// The design follows ui-sdk's number format and parse foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/number/format.ts and parse.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.
import { decimalsOf, roundTo } from "./number-math.js";

const formatters = /* @__PURE__ */ new Map<string, Intl.NumberFormat>();
const defaultDecimals = /* @__PURE__ */ new WeakMap<Intl.NumberFormat, number>();
const symbolCache = /* @__PURE__ */ new Map<string, LocaleSymbols>();

const MINUS_SIGNS = /[\u2212\u2012\u2013\uFE63\uFF0D]/g;
const PLUS_SIGNS = /[\uFE62\uFF0B]/g;
const FULL_WIDTH = /[\uFF10-\uFF19\uFF0C\uFF0E]/g;
const FORMAT_CHARS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const SPACES = /[\s\u00A0\u202F]/g;
const APOSTROPHES = /['\u2019]/g;
const PARENTHESIZED = /^\s*\(.*\)\s*$/;
const COMPLETE_NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;
const PARTIAL_NUMBER = /^-?\d*\.?\d*$/;

interface LocaleSymbols {
  readonly group: string;
  readonly decimal: string;
  readonly strip: readonly string[];
  readonly digits: ReadonlyMap<string, string>;
  readonly divisor: number;
  readonly words: ReadonlyMap<string, number>;
}

const halfWidth = (char: string): string => String.fromCharCode(char.charCodeAt(0) - 0xfee0);

const wordKey = (text: string): string =>
  text.replace(FORMAT_CHARS, "").replace(MINUS_SIGNS, "-").replace(SPACES, "");

export function numberFormatter(
  locale?: string,
  options: Intl.NumberFormatOptions = {},
): Intl.NumberFormat {
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale, options);
    formatters.set(key, formatter);
  }
  return formatter;
}

function intlDecimals(format: Intl.NumberFormatOptions | undefined): number {
  const formatter = numberFormatter(undefined, format);
  let decimals = defaultDecimals.get(formatter);
  if (decimals === undefined) {
    decimals = formatter.resolvedOptions().maximumFractionDigits ?? 0;
    defaultDecimals.set(formatter, decimals);
  }
  return decimals;
}

export function displayOptions(
  format: Intl.NumberFormatOptions | undefined,
  step: number,
  smallStep = step,
): Intl.NumberFormatOptions {
  const options: Intl.NumberFormatOptions = { ...format };
  if (options.maximumFractionDigits === undefined && options.maximumSignificantDigits === undefined) {
    const precision = Math.max(decimalsOf(step), decimalsOf(smallStep));
    const decimals = precision + (options.style === "percent" ? -2 : 0);
    options.maximumFractionDigits = Math.max(
      options.minimumFractionDigits ?? 0,
      decimals,
      intlDecimals(format),
    );
  }
  return options;
}

export function formatNumber(
  value: number | null,
  locale?: string,
  format?: Intl.NumberFormatOptions,
): string {
  if (value === null || !Number.isFinite(value)) return "";
  const formatter = numberFormatter(locale, format);
  const text = formatter.format(value);
  // Some locales write small numbers as words without digits (e.g. Arabic dual) and drop the sign.
  if (value < 0 && !formatter.formatToParts(value).some((part) => part.type === "integer")) {
    const parts = formatter.formatToParts(-3);
    const signIndex = parts.findIndex((part) => part.type === "minusSign");
    if (signIndex >= 0) {
      const prefix = parts
        .slice(0, signIndex + 1)
        .map((part) => part.value)
        .join("");
      return `${prefix}${text}`;
    }
  }
  return text;
}

function symbolsOf(locale: string | undefined, options: Intl.NumberFormatOptions): LocaleSymbols {
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  const cached = symbolCache.get(key);
  if (cached !== undefined) return cached;

  const formatter = numberFormatter(locale, options);
  const samples = [-12345.6, 12345.6, 0, 1, 2, 3, 5, 11, 21, 22, 1.5, 0.1];
  const words = new Map<string, number>();
  const parts = samples.flatMap((sample) => {
    const sampleParts = formatter.formatToParts(sample);
    const formattedKey = wordKey(formatter.format(sample));
    if (
      Number.isInteger(sample) &&
      sample > 0 &&
      !words.has(formattedKey) &&
      !sampleParts.some((part) => part.type === "integer")
    ) {
      words.set(formattedKey, sample);
    }
    return sampleParts;
  });

  const numbering = formatter.resolvedOptions().numberingSystem;
  const separators = numberFormatter(locale, {
    numberingSystem: numbering,
    minimumFractionDigits: 1,
  }).formatToParts(12345.6);
  const findSeparator = (type: "group" | "decimal"): string | undefined =>
    parts.find((part) => part.type === type)?.value ??
    separators.find((part) => part.type === type)?.value;

  const strip = parts
    .filter((part) =>
      part.type === "currency" ||
      part.type === "percentSign" ||
      part.type === "unit" ||
      part.type === "literal" ||
      part.type === "plusSign",
    )
    .map((part) => part.value.trim())
    .filter(Boolean);

  const digitFormatter = numberFormatter(locale, {
    useGrouping: false,
    numberingSystem: numbering,
  });
  const digits = new Map<string, string>();
  for (let digit = 0; digit < 10; digit++) {
    digits.set(digitFormatter.format(digit), String(digit));
  }

  const symbols: LocaleSymbols = {
    group: findSeparator("group") ?? ",",
    decimal: findSeparator("decimal") ?? ".",
    strip: [...new Set(strip)].sort((a, b) => b.length - a.length),
    digits,
    divisor: options.style === "percent" ? 100 : 1,
    words,
  };
  symbolCache.set(key, symbols);
  return symbols;
}

function wordValue(text: string, symbols: LocaleSymbols): number | undefined {
  const key = wordKey(text);
  const negative = key.startsWith("-");
  const matched = symbols.words.get(negative ? key.slice(1) : key);
  return matched === undefined ? undefined : negative ? -matched : matched;
}

function normalize(text: string, symbols: LocaleSymbols): string {
  let result = text
    .replace(FORMAT_CHARS, "")
    .replace(MINUS_SIGNS, "-")
    .replace(PLUS_SIGNS, "+")
    .replace(FULL_WIDTH, halfWidth);
  const negative = PARENTHESIZED.test(result);
  result = Array.from(result, (char) => symbols.digits.get(char) ?? char).join("");
  for (const symbol of symbols.strip) {
    result = result.split(symbol).join("");
  }
  const groupIsSpace = symbols.group.trim() === "";
  const decimalAt = result.indexOf(symbols.decimal);
  if (!groupIsSpace && decimalAt !== -1 && result.includes(symbols.group, decimalAt + 1)) {
    return "?";
  }
  result = groupIsSpace
    ? result.replace(SPACES, "")
    : result.split(symbols.group).join("").replace(SPACES, "");
  if (symbols.group === "'" || symbols.group === "\u2019") {
    result = result.replace(APOSTROPHES, "");
  }
  if (symbols.decimal !== ".") {
    if (symbols.group === ".") result = result.split(".").join("");
    result = result.split(symbols.decimal).join(".");
  }
  if (/^\d.*-$/.test(result)) {
    result = `-${result.slice(0, -1)}`;
  }
  result = result.replace(/^\+/, "");
  return negative ? `-${result.replace(/[()]/g, "")}` : result;
}

export function parseNumber(
  text: string,
  locale?: string,
  format?: Intl.NumberFormatOptions,
): number | null {
  const symbols = symbolsOf(locale, format ?? {});
  const word = wordValue(text, symbols);
  if (word !== undefined) return word / symbols.divisor;
  const normalized = normalize(text, symbols);
  if (!COMPLETE_NUMBER.test(normalized)) return null;
  const raw = Number(normalized);
  const value = raw / symbols.divisor;
  return Number.isFinite(value) ? roundTo(value, decimalsOf(raw) + 2) : null;
}

export function isPartialNumber(
  text: string,
  locale?: string,
  format?: Intl.NumberFormatOptions,
  options: { readonly allowNegative?: boolean } = {},
): boolean {
  const allowNegative = options.allowNegative ?? true;
  const symbols = symbolsOf(locale, format ?? {});
  const word = wordValue(text, symbols);
  if (word !== undefined) return allowNegative || word >= 0;
  const normalized = normalize(text, symbols);
  if (!PARTIAL_NUMBER.test(normalized)) return false;
  return allowNegative || !normalized.startsWith("-");
}

export function inputModeFor(options: {
  readonly min: number;
  readonly step: number;
  readonly locale: string;
  readonly format: Intl.NumberFormatOptions | undefined;
  readonly platform: "ios" | "android" | "other";
}): "text" | "numeric" | "decimal" {
  const negative = options.min < 0;
  const decimal =
    decimalsOf(options.step) > 0 ||
    (options.format !== undefined &&
      (numberFormatter(options.locale, options.format).resolvedOptions().maximumFractionDigits ?? 0) > 0);
  if (options.platform === "ios" && negative) return "text";
  if (options.platform === "android" && negative) return "numeric";
  return decimal ? "decimal" : "numeric";
}

// Shared gauge math, clamping, locale-aware Intl formatting, and ARIA attribute derivation for JokiProgress and
// JokiMeter.
//
// The design follows ui-sdk's gauge foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/gauge/gauge.ts, foundation/number/format.ts and foundation/text/locale.ts, at
// commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache License,
// Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.

/** How a gauge value formats for screen readers and its Value part: `Intl.NumberFormatOptions` or a function. */
export type GaugeFormat = Intl.NumberFormatOptions | ((value: number) => string);

/** Details passed to `getValueLabel` alongside the current value. */
export interface GaugeLabelDetails<Value extends number | null = number | null> {
  /** The value as `format` and `locale` show it. Empty while there is no value. */
  readonly formatted: string;
  /** Where the value sits between `min` and `max`, from `0` to `100`. `null` while there is no value. */
  readonly percent: number | Extract<Value, null>;
  /** The lowest value. */
  readonly min: number;
  /** The highest value. */
  readonly max: number;
}

/** Shared options for gauge components (`JokiProgress` and `JokiMeter`). */
export interface GaugeOptions<Value extends number | null = number | null> {
  /** The lowest value. Defaults to `0`. */
  readonly min?: number | undefined;
  /** The highest value. Defaults to `100`. */
  readonly max?: number | undefined;
  /**
   * How the value reads, for screen readers and the Value part: `Intl.NumberFormat` options or a function of the
   * value. A percent style shows where the value sits between `min` and `max`; any other style shows the value itself.
   */
  readonly format?: GaugeFormat | undefined;
  /**
   * The locale used to format the value. Without one, server rendering and initial hydration use `en-US` so markup
   * never disagrees, then mount adopts the nearest `[lang]` or the browser's language.
   */
  readonly locale?: string | undefined;
  /** Custom accessible value text (`aria-valuetext`), e.g. `"3 of 12 files"`. */
  readonly getValueLabel?: ((value: Value, details: GaugeLabelDetails<Value>) => string) | undefined;
}

/** Normalized gauge configuration used by formatting and ARIA helpers. */
export interface GaugeSettings<Value extends number | null = number | null> {
  readonly min: number;
  readonly max: number;
  readonly format: GaugeFormat | undefined;
  readonly locale: string | undefined;
  readonly pageLocale?: string | null | undefined;
  readonly getValueLabel: ((value: Value, details: GaugeLabelDetails<Value>) => string) | undefined;
}

/** ARIA range attributes derived from a gauge value and its bounds. */
export interface GaugeAriaAttributes {
  readonly "aria-valuemin": string;
  readonly "aria-valuemax": string;
  readonly "aria-valuenow": string | undefined;
  readonly "aria-valuetext": string | undefined;
}

const formatters = /* @__PURE__ */ new Map<string, Intl.NumberFormat>();

/** Returns `value` when it is a finite number, otherwise `fallback`. */
export function finite(value: number | null | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Clamps `value` to `[min, max]`. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Normalizes gauge options into finite bounds (`max >= min`) and formatting settings. */
export function gaugeSettings<Value extends number | null = number | null>(
  options: GaugeOptions<Value> & { readonly pageLocale?: string | null | undefined },
): GaugeSettings<Value> {
  const min = finite(options.min, 0);
  return {
    min,
    max: Math.max(min, finite(options.max, 100)),
    format: options.format,
    locale: options.locale,
    pageLocale: options.pageLocale,
    getValueLabel: options.getValueLabel,
  };
}

/** Where `value` sits between `min` and `max`, from `0` to `100`, clamped. */
export function percentBetween(value: number, min: number, max: number): number {
  if (max <= min) return value >= max ? 100 : 0;
  return ((clamp(value, min, max) - min) / (max - min)) * 100;
}

/** Rounds a percentage to four decimal places for clean CSS values. */
export function roundPercent(percent: number): number {
  return Math.round(percent * 1e4) / 1e4;
}

/** Canonicalizes a BCP 47 language tag, returning `undefined` when invalid or empty. */
export function toLocale(tag: string | null | undefined): string | undefined {
  if (!tag) return undefined;
  try {
    const clean = tag.split(/[.@]/)[0]?.replaceAll("_", "-") ?? "";
    return clean ? Intl.getCanonicalLocales(clean)[0] : undefined;
  } catch {
    return undefined;
  }
}

/** Reads the page's effective locale from the nearest `[lang]` ancestor, falling back to `navigator`. */
export function resolvePageLocale(el?: Element | null): string | undefined {
  if (typeof document === "undefined") return undefined;
  const lang = (el ?? document.documentElement).closest("[lang]")?.getAttribute("lang");
  const fromLang = toLocale(lang);
  if (fromLang !== undefined) return fromLang;
  if (typeof navigator === "undefined") return undefined;
  return toLocale(navigator.languages?.[0] ?? navigator.language);
}

/** Picks the effective locale: explicit prop, then mounted page locale, then `"en-US"`. */
export function resolveGaugeLocale(locale: string | undefined, pageLocale: string | null | undefined): string {
  return locale ?? pageLocale ?? "en-US";
}

/** Returns a cached `Intl.NumberFormat` for the given locale and options. */
export function numberFormatter(locale: string, options: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale, options);
    formatters.set(key, formatter);
  }
  return formatter;
}

/** Formats a numeric value using a function or cached `Intl.NumberFormat`. Empty for `null` or non-finite values. */
export function formatGaugeNumber(value: number | null, locale: string, format?: GaugeFormat): string {
  if (value === null || !Number.isFinite(value)) return "";
  if (typeof format === "function") return format(value);
  const formatter = numberFormatter(locale, format);
  const text = formatter.format(value);
  if (value < 0 && !formatter.formatToParts(value).some((part) => part.type === "integer")) {
    const parts = formatter.formatToParts(-3);
    const signIndex = parts.findIndex((part) => part.type === "minusSign");
    if (signIndex >= 0) {
      return `${parts
        .slice(0, signIndex + 1)
        .map((part) => part.value)
        .join("")}${text}`;
    }
  }
  return text;
}

/** Formats a gauge value according to its settings. Percent style formats the clamped ratio; other styles format `value`. */
export function formatGaugeValue<Value extends number | null>(
  value: Value,
  settings: GaugeSettings<Value>,
): string {
  if (value === null) return "";
  const { format, min, max } = settings;
  const locale = resolveGaugeLocale(settings.locale, settings.pageLocale);
  if (typeof format === "function") return format(value);
  if (format !== undefined && format.style !== "percent") {
    return formatGaugeNumber(value, locale, format);
  }
  return formatGaugeNumber(percentBetween(value, min, max) / 100, locale, format ?? { style: "percent" });
}

/** Computes `aria-valuetext` from `getValueLabel` or the formatted value. */
export function gaugeValueText<Value extends number | null>(
  value: Value,
  settings: GaugeSettings<Value>,
): string | undefined {
  const formatted = formatGaugeValue(value, settings);
  if (settings.getValueLabel === undefined) return formatted || undefined;
  const percent = (value === null ? null : percentBetween(value, settings.min, settings.max)) as
    | number
    | Extract<Value, null>;
  const text = settings.getValueLabel(value, {
    formatted,
    percent,
    min: settings.min,
    max: settings.max,
  });
  return text || undefined;
}

/** Derives `aria-valuemin`, `aria-valuemax`, clamped `aria-valuenow` (omitted when `null`), and `aria-valuetext`. */
export function gaugeAria<Value extends number | null>(
  value: Value,
  settings: GaugeSettings<Value>,
): GaugeAriaAttributes {
  return {
    "aria-valuemin": String(settings.min),
    "aria-valuemax": String(settings.max),
    "aria-valuenow": value === null ? undefined : String(clamp(value, settings.min, settings.max)),
    "aria-valuetext": gaugeValueText(value, settings),
  };
}

/** Inline styles placing the indicator from the track's start, as wide as `percent`, or `undefined` when indeterminate. */
export function gaugeIndicatorStyle(percent: number | null): Record<string, string> | undefined {
  if (percent === null) return undefined;
  return { "inset-inline-start": "0", width: `${roundPercent(percent)}%` };
}

// Pure slider math, step snapping, multi-thumb bounds, keyboard target mapping, pointer geometry, and formatting.
//
// The design follows ui-sdk's slider and numeric foundations (https://github.com/vercel-labs/ui,
// packages/core/src/components/slider/slider-values.ts and packages/core/src/foundation/number/{steps,keys,format}.ts,
// at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache License,
// Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.

import { clamp, finite, roundPercent, type GaugeFormat } from "../shared/gauge.js";

export type SliderOrientation = "horizontal" | "vertical";
export type SliderValue = number | number[];

export interface StepRange {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

export interface SliderRange extends StepRange {
  readonly largeStep: number;
  readonly minStepsBetweenThumbs: number;
}

export interface ThumbBounds {
  readonly lower: number;
  readonly upper: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface BoxRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export function decimalsOf(value: number): number {
  if (!Number.isFinite(value) || Number.isInteger(value)) return 0;
  const [mantissa = "", exponent] = String(value).toLowerCase().split("e");
  const decimals = (mantissa.split(".")[1] ?? "").length;
  return Math.max(0, decimals - Number(exponent ?? 0));
}

export function roundTo(value: number, decimals: number): number {
  return Number(value.toFixed(Math.min(decimals, 100)));
}

function stepCount(distance: number, step: number): number {
  return Number((distance / step).toPrecision(15));
}

function stepBase(range: StepRange): number {
  return Number.isFinite(range.min) ? range.min : 0;
}

function precisionOf(range: StepRange): number {
  return Math.max(decimalsOf(range.step), decimalsOf(stepBase(range)));
}

export function maxOnGrid(range: StepRange): number {
  if (!Number.isFinite(range.max) || !(range.step > 0)) return range.max;
  const base = stepBase(range);
  const steps = Math.floor(stepCount(range.max - base, range.step));
  return roundTo(base + steps * range.step, precisionOf(range));
}

export function snapToStep(value: number, range: StepRange): number {
  if (!(range.step > 0)) return clamp(value, range.min, range.max);
  const base = stepBase(range);
  const snapped = roundTo(base + Math.round(stepCount(value - base, range.step)) * range.step, precisionOf(range));
  return roundTo(clamp(snapped, range.min, maxOnGrid(range)), precisionOf(range));
}

export function stepValue(value: number, steps: number, range: StepRange): number {
  if (!(range.step > 0)) return clamp(value + steps, range.min, range.max);
  const base = stepBase(range);
  const position = stepCount(value - base, range.step);
  const from = Number.isInteger(position) ? position : steps > 0 ? Math.floor(position) : Math.ceil(position);
  const next = base + (from + steps) * range.step;
  return roundTo(clamp(next, range.min, maxOnGrid(range)), precisionOf(range));
}

export function resolveRange(options: {
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  readonly largeStep?: number | undefined;
  readonly minStepsBetweenThumbs?: number | undefined;
}): SliderRange {
  const min = finite(options.min, 0);
  const max = Math.max(min, finite(options.max, 100));
  const rawStep = options.step;
  const step = typeof rawStep === "number" && Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 1;
  const rawLarge = options.largeStep;
  const largeStep =
    typeof rawLarge === "number" && Number.isFinite(rawLarge) && rawLarge > 0 ? rawLarge : step * 10;
  const rawGap = options.minStepsBetweenThumbs;
  const minStepsBetweenThumbs =
    typeof rawGap === "number" && Number.isFinite(rawGap) && rawGap > 0 ? rawGap : 0;
  return { min, max, step, largeStep, minStepsBetweenThumbs };
}

export function valuesOf(value: SliderValue): readonly number[] {
  return Array.isArray(value) ? value : [value];
}

export function shapeValue(values: readonly number[], like: SliderValue): SliderValue {
  return Array.isArray(like) ? values.slice() : (values[0] ?? 0);
}

export function sameSliderValue(a: SliderValue | readonly number[], b: SliderValue | readonly number[]): boolean {
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (!Array.isArray(a) || !Array.isArray(b)) return Object.is(a, b);
  if (a.length !== b.length) return false;
  return a.every((item, index) => Object.is(item, b[index]));
}

export function normalizeValue(value: SliderValue, range: StepRange): SliderValue {
  if (!Array.isArray(value)) return clamp(finite(value, range.min), range.min, range.max);
  if (value.length === 0) return [range.min];
  return value.map((item) => clamp(finite(item, range.min), range.min, range.max)).sort((a, b) => a - b);
}

export function boundsBetween(
  before: number | undefined,
  after: number | undefined,
  range: SliderRange,
): ThumbBounds {
  const gap = range.minStepsBetweenThumbs * range.step;
  const end = maxOnGrid(range);
  const lower = clamp(before === undefined ? range.min : before + gap, range.min, end);
  const upper = clamp(after === undefined ? end : after - gap, lower, end);
  return { lower, upper };
}

export function thumbBounds(values: readonly number[], index: number, range: SliderRange): ThumbBounds {
  return boundsBetween(index > 0 ? values[index - 1] : undefined, values[index + 1], range);
}

export function moveThumb(
  values: readonly number[],
  index: number,
  target: number,
  range: SliderRange,
): readonly number[] {
  const { lower, upper } = thumbBounds(values, index, range);
  const next = clamp(snapToStep(target, range), lower, upper);
  if (next === values[index]) return values;
  const result = values.slice();
  result[index] = next;
  return result;
}

export function keyTarget(
  key: string,
  options: {
    readonly shiftKey?: boolean;
    readonly rtl?: boolean;
    readonly orientation?: SliderOrientation;
  },
  value: number,
  bounds: ThumbBounds,
  range: SliderRange,
): number | null {
  if (key === "Home") return bounds.lower;
  if (key === "End") return bounds.upper;
  if (key === "PageUp" || key === "PageDown") {
    const direction = key === "PageUp" ? 1 : -1;
    return snapToStep(clamp(value + direction * range.largeStep, range.min, range.max), range);
  }
  const orientation = options.orientation ?? "horizontal";
  const flip = options.rtl === true && orientation === "horizontal" ? -1 : 1;
  const direction =
    key === "ArrowUp"
      ? 1
      : key === "ArrowDown"
        ? -1
        : key === "ArrowRight"
          ? flip
          : key === "ArrowLeft"
            ? -flip
            : 0;
  if (direction === 0) return null;
  if (options.shiftKey === true) {
    return snapToStep(clamp(value + direction * range.largeStep, range.min, range.max), range);
  }
  return stepValue(value, direction, range);
}

export function stackAt(values: readonly number[], index: number): number[] {
  const stack: number[] = [];
  const target = values[index];
  for (let other = 0; other < values.length; other++) {
    if (values[other] === target) stack.push(other);
  }
  return stack;
}

export function thumbForPress(
  values: readonly number[],
  pressed: number,
): { readonly index: number | null; readonly stack: readonly number[] } {
  let nearest = 0;
  for (let index = 1; index < values.length; index++) {
    if (Math.abs((values[index] ?? 0) - pressed) < Math.abs((values[nearest] ?? 0) - pressed)) {
      nearest = index;
    }
  }
  const stack = stackAt(values, nearest);
  if (stack.length === 1) return { index: nearest, stack };
  const value = values[nearest] ?? 0;
  if (pressed < value) return { index: stack[0] ?? 0, stack };
  if (pressed > value) return { index: stack[stack.length - 1] ?? 0, stack };
  return { index: null, stack };
}

export function thumbForDirection(stack: readonly number[], direction: number): number {
  return direction < 0 ? (stack[0] ?? 0) : (stack[stack.length - 1] ?? 0);
}

export function percentOf(value: number, range: StepRange): number {
  if (!(range.max > range.min)) return 0;
  return roundPercent(((clamp(value, range.min, range.max) - range.min) / (range.max - range.min)) * 100);
}

export function fractionAlong(
  point: Point,
  box: BoxRect,
  options: { readonly rtl?: boolean; readonly vertical?: boolean } = {},
): number {
  const fraction = options.vertical
    ? (box.top + box.height - point.y) / box.height
    : options.rtl
      ? (box.left + box.width - point.x) / box.width
      : (point.x - box.left) / box.width;
  return Number.isFinite(fraction) ? fraction : 0;
}

export function valueAt(fraction: number, range: StepRange): number {
  return range.min + fraction * (range.max - range.min);
}

export function formatSubmittedValue(value: SliderValue): string {
  return Array.isArray(value) ? value.join("/") : String(value);
}

const numberFormatters = /* @__PURE__ */ new Map<string, Intl.NumberFormat>();
const defaultMaxFractionDigits = /* @__PURE__ */ new WeakMap<Intl.NumberFormat, number>();

function getFormatter(locale: string | undefined, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let formatter = numberFormatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale, options);
    numberFormatters.set(key, formatter);
  }
  return formatter;
}

function defaultDecimalsFor(format: Intl.NumberFormatOptions | undefined): number {
  const formatter = getFormatter(undefined, format ?? {});
  let decimals = defaultMaxFractionDigits.get(formatter);
  if (decimals === undefined) {
    decimals = formatter.resolvedOptions().maximumFractionDigits ?? 0;
    defaultMaxFractionDigits.set(formatter, decimals);
  }
  return decimals;
}

export function formatSliderNumber(
  value: number,
  step: number,
  locale: string,
  format: GaugeFormat | undefined,
): string {
  if (!Number.isFinite(value)) return "";
  if (typeof format === "function") return format(value);
  const options: Intl.NumberFormatOptions = { ...format };
  if (options.maximumFractionDigits === undefined && options.maximumSignificantDigits === undefined) {
    const stepDecimals = decimalsOf(step) + (options.style === "percent" ? -2 : 0);
    options.maximumFractionDigits = Math.max(options.minimumFractionDigits ?? 0, stepDecimals, defaultDecimalsFor(format));
  }
  return getFormatter(locale, options).format(value);
}

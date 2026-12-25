// Numeric range, step grid, clamping, rounding, and keyboard move mapping for JokiNumberInput.
//
// The design follows ui-sdk's number foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/number/steps.ts and keys.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.
import { clamp } from "../shared/gauge.js";
import { isInputMethodKeydown } from "../shared/input-method.js";

export type NumberStepSize = "step" | "large" | "small";

export type NumberMove =
  | { readonly direction: 1 | -1; readonly size: NumberStepSize }
  | { readonly bound: "min" | "max" };

export interface StepRange {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

export interface NumberSettings {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly largeStep: number;
  readonly smallStep: number;
}

export function decimalsOf(value: number): number {
  if (!Number.isFinite(value) || Number.isInteger(value)) return 0;
  const [mantissa = "", exponent] = String(value).toLowerCase().split("e");
  const decimals = (mantissa.split(".")[1] ?? "").length;
  return Math.max(0, decimals - Number(exponent ?? 0));
}

export function roundTo(value: number, decimals: number): number {
  const rounded = Number(value.toFixed(Math.min(decimals, 100)));
  return Object.is(rounded, -0) ? 0 : rounded;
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

function onGrid(value: number, range: StepRange): number {
  if (!(range.step > 0)) return value;
  const base = stepBase(range);
  return roundTo(base + Math.round(stepCount(value - base, range.step)) * range.step, precisionOf(range));
}

export function snapToStep(value: number, range: StepRange): number {
  if (!(range.step > 0)) return clamp(value, range.min, range.max);
  return roundTo(clamp(onGrid(value, range), range.min, maxOnGrid(range)), precisionOf(range));
}

export function stepValue(value: number, steps: number, range: StepRange): number {
  if (!(range.step > 0)) return clamp(value + steps, range.min, range.max);
  const base = stepBase(range);
  const position = stepCount(value - base, range.step);
  const from = Number.isInteger(position) ? position : steps > 0 ? Math.floor(position) : Math.ceil(position);
  const next = base + (from + steps) * range.step;
  return roundTo(clamp(next, range.min, maxOnGrid(range)), precisionOf(range));
}

export function resolveNumberSettings(options: {
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  readonly largeStep?: number | undefined;
  readonly smallStep?: number | undefined;
  readonly format?: Intl.NumberFormatOptions | undefined;
}): NumberSettings {
  const { style, maximumFractionDigits, minimumFractionDigits } = options.format ?? {};
  const fallback =
    style === "percent" ? 10 ** -(2 + (maximumFractionDigits ?? minimumFractionDigits ?? 0)) : 1;
  const step = typeof options.step === "number" && options.step > 0 ? options.step : fallback;
  const largeStep =
    typeof options.largeStep === "number" && options.largeStep > 0 ? options.largeStep : step * 10;
  const smallStep =
    typeof options.smallStep === "number" && options.smallStep > 0
      ? options.smallStep
      : roundTo(step / 10, decimalsOf(step) + 1);
  return {
    min: typeof options.min === "number" && !Number.isNaN(options.min) ? options.min : -Infinity,
    max: typeof options.max === "number" && !Number.isNaN(options.max) ? options.max : Infinity,
    step,
    largeStep,
    smallStep,
  };
}

export function atBound(
  value: number | null,
  range: StepRange,
  direction: 1 | -1,
  step = range.step,
): boolean {
  if (value === null) return false;
  return direction > 0 ? value >= maxOnGrid({ ...range, step }) : value <= range.min;
}

export function stepSizeFromModifiers(event: { readonly shiftKey: boolean; readonly altKey: boolean }): NumberStepSize {
  if (event.shiftKey) return "large";
  if (event.altKey) return "small";
  return "step";
}

export function stepFromKey(event: KeyboardEvent): NumberMove | null {
  if (isInputMethodKeydown(event) || event.ctrlKey || event.metaKey) return null;
  if (event.key === "ArrowUp") return { direction: 1, size: stepSizeFromModifiers(event) };
  if (event.key === "ArrowDown") return { direction: -1, size: stepSizeFromModifiers(event) };
  if (event.altKey) return null;
  if (event.key === "PageUp") return { direction: 1, size: "large" };
  if (event.key === "PageDown") return { direction: -1, size: "large" };
  if (event.key === "Home") return { bound: "min" };
  if (event.key === "End") return { bound: "max" };
  return null;
}

export function computeSteppedValue(
  from: number | null,
  steps: number,
  size: NumberStepSize,
  settings: NumberSettings,
): number {
  const base = from ?? 0;
  const range: StepRange = { min: settings.min, max: settings.max, step: settings.step };
  if (size === "large") {
    return snapToStep(clamp(base + steps * settings.largeStep, settings.min, settings.max), range);
  }
  if (size === "small") {
    return stepValue(base, steps, { ...range, step: settings.smallStep });
  }
  return stepValue(base, steps, range);
}

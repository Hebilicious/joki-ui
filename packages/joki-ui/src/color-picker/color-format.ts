/* CSS Color 4 serializer with sRGB clipping, precision rounding, and `none` preservation.

   Follows ui-sdk's color formatter (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/color/format.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { clamp } from "../shared/gauge.js";
import { convertColor, type Color, type ColorSpace } from "./color-convert.js";

/** Target syntax for `formatColor`: `"hex"`, or any CSS Color 4 space (`"srgb"` writes `rgb()`). */
export type ColorFormat = Exclude<ColorSpace, "hsv"> | "hex";

export interface ColorFormatOptions {
  /** Significant digits per channel relative to its range. Defaults to `5`. */
  readonly precision?: number | undefined;
}

interface Syntax {
  readonly name: string;
  readonly scale: number;
  readonly ranges: readonly [number, number, number];
  readonly percent?: boolean;
}

const SYNTAXES: Record<Exclude<ColorFormat, "hex">, Syntax> = {
  srgb: { name: "rgb", scale: 255, ranges: [255, 255, 255] },
  hsl: { name: "hsl", scale: 1, ranges: [360, 100, 100], percent: true },
  hwb: { name: "hwb", scale: 1, ranges: [360, 100, 100], percent: true },
  lab: { name: "lab", scale: 1, ranges: [100, 125, 125] },
  lch: { name: "lch", scale: 1, ranges: [100, 150, 360] },
  oklab: { name: "oklab", scale: 1, ranges: [1, 0.4, 0.4] },
  oklch: { name: "oklch", scale: 1, ranges: [1, 0.4, 360] },
  "srgb-linear": { name: "color(srgb-linear", scale: 1, ranges: [1, 1, 1] },
  "display-p3": { name: "color(display-p3", scale: 1, ranges: [1, 1, 1] },
  "xyz-d65": { name: "color(xyz-d65", scale: 1, ranges: [1, 1, 1] },
  "xyz-d50": { name: "color(xyz-d50", scale: 1, ranges: [1, 1, 1] },
};

function isSrgbBound(format: ColorFormat): boolean {
  return format === "hex" || format === "srgb" || format === "hsl" || format === "hwb";
}

function writeNumber(value: number, range: number, precision: number): string {
  const digits = range < 1 ? 1 : Math.floor(Math.log10(range)) + 1;
  const text = value.toFixed(Math.max(0, precision - digits));
  const trimmed = text.includes(".") ? text.replace(/\.?0+$/, "") : text;
  return trimmed === "-0" ? "0" : trimmed;
}

function clampChannel(value: number | null, max: number): number | null {
  return value === null ? null : clamp(value, 0, max);
}

function fitToFormat(color: Color, format: ColorFormat): Color {
  const space = format === "hex" ? "srgb" : format;
  const bound = isSrgbBound(format);
  if (color.space === space) {
    if (!bound) return color;
    const [first, second, third] = color.coords;
    const max = space === "srgb" ? 1 : 100;
    return {
      space,
      coords: [
        space === "srgb" ? clampChannel(first, 1) : first,
        clampChannel(second, max),
        clampChannel(third, max),
      ],
      alpha: color.alpha,
    };
  }
  let source = color;
  if (bound) {
    const srgb = convertColor(color, "srgb");
    source = {
      space: "srgb",
      coords: [
        clamp(srgb.coords[0] ?? 0, 0, 1),
        clamp(srgb.coords[1] ?? 0, 0, 1),
        clamp(srgb.coords[2] ?? 0, 0, 1),
      ],
      alpha: srgb.alpha,
    };
  }
  const converted = convertColor(source, space);
  return {
    space,
    coords: [converted.coords[0] ?? 0, converted.coords[1] ?? 0, converted.coords[2] ?? 0],
    alpha: converted.alpha,
  };
}

function writeHex(color: Color): string {
  const alpha = clamp(color.alpha, 0, 1);
  const values =
    alpha < 1
      ? [color.coords[0] ?? 0, color.coords[1] ?? 0, color.coords[2] ?? 0, alpha]
      : [color.coords[0] ?? 0, color.coords[1] ?? 0, color.coords[2] ?? 0];
  return `#${values
    .map((value) =>
      Math.round(clamp(value, 0, 1) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/**
 * Formats a color as CSS in `format` (or its own space; HSV writes `hsl()`), clipping wide colors for sRGB formats.
 * Preserves `null` coordinates as `none` when already in the target space, and writes `0` for channels lost in conversion.
 */
export function formatColor(color: Color, format?: ColorFormat, options: ColorFormatOptions = {}): string {
  const target: ColorFormat = format ?? (color.space === "hsv" ? "hsl" : color.space);
  const precision = options.precision ?? 5;
  const fitted = fitToFormat(color, target);
  if (target === "hex") return writeHex(fitted);
  const { name, scale, ranges, percent } = SYNTAXES[target];
  const channels = fitted.coords.map((value, index) => {
    if (value === null) return "none";
    const text = writeNumber(value * scale, ranges[index] ?? 1, precision);
    return percent && index > 0 ? `${text}%` : text;
  });
  const alphaValue = clamp(fitted.alpha, 0, 1);
  const alpha = alphaValue < 1 ? ` / ${writeNumber(alphaValue, 1, precision)}` : "";
  return `${name}${name.startsWith("color(") ? " " : "("}${channels.join(" ")}${alpha})`;
}

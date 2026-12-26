/* CSS Color 4 color mixing with premultiplied alpha, missing channel carry-forward, and hue interpolation.

   Follows ui-sdk's color mixer (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/color/mix.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { clamp } from "../shared/gauge.js";
import { convertColor, normalizeHue, type Color, type ColorSpace } from "./color-convert.js";

export type ColorHueInterpolation = "shorter" | "longer" | "increasing" | "decreasing";

export interface ColorMixOptions {
  /** Interpolation and result space. Defaults to `"oklab"`. */
  readonly space?: ColorSpace | undefined;
  /** Hue arc direction in polar spaces. Defaults to `"shorter"`. */
  readonly hue?: ColorHueInterpolation | undefined;
}

function hueChannelIndex(space: ColorSpace): number {
  switch (space) {
    case "hsl":
    case "hsv":
    case "hwb":
      return 0;
    case "lch":
    case "oklch":
      return 2;
    default:
      return -1;
  }
}

function adjustHuePair(
  first: number,
  second: number,
  method: ColorHueInterpolation,
): [number, number] {
  const delta = second - first;
  switch (method) {
    case "shorter":
      if (delta > 180) return [first + 360, second];
      if (delta < -180) return [first, second + 360];
      return [first, second];
    case "longer":
      if (delta > 0 && delta < 180) return [first + 360, second];
      if (delta > -180 && delta <= 0) return [first, second + 360];
      return [first, second];
    case "increasing":
      return delta < 0 ? [first, second + 360] : [first, second];
    case "decreasing":
      return delta > 0 ? [first + 360, second] : [first, second];
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
}

function mixChannel(
  own: number | null,
  other: number | null,
  isHue: boolean,
  aAlpha: number,
  bAlpha: number,
  alpha: number,
  weight: number,
  hueMethod: ColorHueInterpolation,
): number | null {
  if (own === null && other === null) return null;
  const from = own ?? other;
  const to = other ?? own;
  if (from === null || to === null) return null;
  if (isHue) {
    const [start, end] = adjustHuePair(normalizeHue(from), normalizeHue(to), hueMethod);
    return normalizeHue(start + (end - start) * weight);
  }
  const premultiplied = from * aAlpha + (to * bAlpha - from * aAlpha) * weight;
  return alpha === 0 ? from + (to - from) * weight : premultiplied / alpha;
}

type AnalogousCategory =
  | "red"
  | "green"
  | "blue"
  | "lightness"
  | "colorfulness"
  | "hue"
  | "opponent-a"
  | "opponent-b";

const ANALOGOUS_CHANNELS: Record<
  ColorSpace,
  readonly [AnalogousCategory | null, AnalogousCategory | null, AnalogousCategory | null]
> = {
  srgb: ["red", "green", "blue"],
  "srgb-linear": ["red", "green", "blue"],
  "display-p3": ["red", "green", "blue"],
  "xyz-d65": ["red", "green", "blue"],
  "xyz-d50": ["red", "green", "blue"],
  hsl: ["hue", "colorfulness", "lightness"],
  hsv: ["hue", "colorfulness", null],
  hwb: ["hue", null, null],
  lab: ["lightness", "opponent-a", "opponent-b"],
  lch: ["lightness", "colorfulness", "hue"],
  oklab: ["lightness", "opponent-a", "opponent-b"],
  oklch: ["lightness", "colorfulness", "hue"],
};

function hasChromaticityPair(space: ColorSpace): boolean {
  return space === "lab" || space === "lch" || space === "oklab" || space === "oklch";
}

function convertForMix(color: Color, space: ColorSpace): Color {
  const converted = convertColor(color, space);
  if (color.space === space) return converted;
  const sourceCategories = ANALOGOUS_CHANNELS[color.space];
  const targetCategories = ANALOGOUS_CHANNELS[space];
  const missing = new Set<AnalogousCategory>();
  for (let i = 0; i < 3; i++) {
    const category = sourceCategories[i];
    if (color.coords[i] === null && category != null) {
      missing.add(category);
    }
  }
  const missingChromaPair =
    hasChromaticityPair(color.space) &&
    hasChromaticityPair(space) &&
    color.coords[1] === null &&
    color.coords[2] === null;
  if (missing.size === 0 && !missingChromaPair) return converted;
  const coords: Color["coords"] = [
    targetCategories[0] !== null && missing.has(targetCategories[0]) ? null : converted.coords[0],
    missingChromaPair || (targetCategories[1] !== null && missing.has(targetCategories[1]))
      ? null
      : converted.coords[1],
    missingChromaPair || (targetCategories[2] !== null && missing.has(targetCategories[2]))
      ? null
      : converted.coords[2],
  ];
  return { space: converted.space, coords, alpha: converted.alpha };
}

/** Mixes `amount` (`0..1`) of `second` into `first` with CSS `color-mix()` semantics (Oklab by default). */
export function mixColor(
  first: Color,
  second: Color,
  amount = 0.5,
  options: ColorMixOptions = {},
): Color {
  const space = options.space ?? "oklab";
  const hueMethod = options.hue ?? "shorter";
  const hueIndex = hueChannelIndex(space);
  const weight = clamp(amount, 0, 1);
  const a = convertForMix(first, space);
  const b = convertForMix(second, space);
  const alpha = a.alpha + (b.alpha - a.alpha) * weight;
  return {
    space,
    coords: [
      mixChannel(a.coords[0], b.coords[0], hueIndex === 0, a.alpha, b.alpha, alpha, weight, hueMethod),
      mixChannel(a.coords[1], b.coords[1], hueIndex === 1, a.alpha, b.alpha, alpha, weight, hueMethod),
      mixChannel(a.coords[2], b.coords[2], hueIndex === 2, a.alpha, b.alpha, alpha, weight, hueMethod),
    ],
    alpha,
  };
}

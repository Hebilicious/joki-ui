/* Per-space color-picker channel metadata, gradients, accessible descriptions, and step snapping.

   Follows ui-sdk's color-picker channels helper (https://github.com/vercel-labs/ui,
   packages/core/src/components/color-picker/color-picker-channels.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { clamp } from "../shared/gauge.js";
import { convertColor, normalizeHue, type Color } from "./color-convert.js";
import { formatColor } from "./color-format.js";
import { isInGamut, toGamut, type ColorGamut } from "./color-gamut.js";
import { parseColor } from "./color-parse.js";

export type ColorPickerSpace = "hsv" | "hsl" | "srgb" | "oklch";

export type ColorChannel =
  | "hue"
  | "saturation"
  | "brightness"
  | "lightness"
  | "chroma"
  | "red"
  | "green"
  | "blue"
  | "alpha";

export interface ChannelSpec {
  readonly index: 0 | 1 | 2 | 3;
  readonly max: number;
  readonly step: number;
  readonly scale: number;
  readonly unit: "°" | "%" | "";
}

export interface Channel extends ChannelSpec {
  readonly name: ColorChannel;
  readonly label: string;
}

const HUE_SPEC: ChannelSpec = { index: 0, max: 360, step: 1, scale: 1, unit: "°" };
const ALPHA_SPEC: ChannelSpec = { index: 3, max: 100, step: 1, scale: 100, unit: "%" };

function percentSpec(index: 0 | 1 | 2): ChannelSpec {
  return { index, max: 100, step: 1, scale: 1, unit: "%" };
}

function byteSpec(index: 0 | 1 | 2): ChannelSpec {
  return { index, max: 255, step: 1, scale: 255, unit: "" };
}

const CHANNELS: Record<ColorPickerSpace, Partial<Record<ColorChannel, ChannelSpec>>> = {
  hsv: { hue: HUE_SPEC, saturation: percentSpec(1), brightness: percentSpec(2), alpha: ALPHA_SPEC },
  hsl: { hue: HUE_SPEC, saturation: percentSpec(1), lightness: percentSpec(2), alpha: ALPHA_SPEC },
  srgb: { red: byteSpec(0), green: byteSpec(1), blue: byteSpec(2), alpha: ALPHA_SPEC },
  oklch: {
    lightness: { index: 0, max: 100, step: 0.1, scale: 100, unit: "%" },
    chroma: { index: 1, max: 0.4, step: 0.001, scale: 1, unit: "" },
    hue: { ...HUE_SPEC, index: 2 },
    alpha: ALPHA_SPEC,
  },
};

const LABELS: Record<ColorChannel, string> = {
  hue: "Hue",
  saturation: "Saturation",
  brightness: "Brightness",
  lightness: "Lightness",
  chroma: "Chroma",
  red: "Red",
  green: "Green",
  blue: "Blue",
  alpha: "Alpha",
};

export const defaultAxes: Record<
  ColorPickerSpace,
  { readonly x: ColorChannel; readonly y: ColorChannel; readonly slider: ColorChannel }
> = {
  hsv: { x: "saturation", y: "brightness", slider: "hue" },
  hsl: { x: "saturation", y: "lightness", slider: "hue" },
  srgb: { x: "red", y: "green", slider: "blue" },
  oklch: { x: "chroma", y: "lightness", slider: "hue" },
};

export function spaceOf(space: string | undefined): ColorPickerSpace {
  switch (space) {
    case "hsv":
    case "hsl":
    case "srgb":
    case "oklch":
      return space;
    default:
      return "hsv";
  }
}

export function channelOf(space: ColorPickerSpace, channel: ColorChannel | undefined): Channel {
  const table = CHANNELS[space];
  const fallback = defaultAxes[space].slider;
  const spec = channel !== undefined ? table[channel] : undefined;
  const name = spec !== undefined && channel !== undefined ? channel : fallback;
  const resolved = spec ?? table[fallback] ?? ALPHA_SPEC;
  return { name, label: LABELS[name], ...resolved };
}

export function black(space: ColorPickerSpace): Color {
  return convertColor({ space: "srgb", coords: [0, 0, 0], alpha: 1 }, space);
}

export function inSpace(color: Color, space: ColorPickerSpace): Color {
  return convertColor(space === "oklch" ? color : toGamut(color, "srgb"), space);
}

export function colorIn(text: string, space: ColorPickerSpace): Color | null {
  const parsed = parseColor(text);
  return parsed ? inSpace(parsed, space) : null;
}

export function readChannel(color: Color, spec: ChannelSpec): number {
  const coord = spec.index === 3 ? color.alpha : color.coords[spec.index];
  return Number(((coord ?? 0) * spec.scale).toFixed(4));
}

export function withChannel(color: Color, spec: ChannelSpec, value: number): Color {
  const coord = clamp(value, 0, spec.max) / spec.scale;
  if (spec.index === 3) {
    return { space: color.space, coords: color.coords, alpha: coord };
  }
  const coords: Color["coords"] = [color.coords[0], color.coords[1], color.coords[2]];
  coords[spec.index] = coord;
  return { space: color.space, coords, alpha: color.alpha };
}

function stepDecimals(step: number): number {
  return step < 1 ? String(step).length - 2 : 0;
}

export function snapChannelValue(value: number, spec: Pick<ChannelSpec, "max" | "step">): number {
  const bounded = clamp(value, 0, spec.max);
  const steps = Math.round(Number((bounded / spec.step).toPrecision(15)));
  const snapped = clamp(steps * spec.step, 0, spec.max);
  const rounded = Number(snapped.toFixed(stepDecimals(spec.step)));
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function channelText(value: number, spec: ChannelSpec): string {
  const rounded = Number(value.toFixed(stepDecimals(spec.step)));
  return `${Object.is(rounded, -0) ? 0 : rounded}${spec.unit}`;
}

export function shown(color: Color, gamut: ColorGamut | false): Color {
  return gamut !== false && !isInGamut(color, gamut) ? toGamut(color, gamut) : color;
}

export function cssOf(color: Color): string {
  return formatColor(
    color,
    color.space === "hsv" ? "hsl" : color.space === "oklch" ? "oklch" : color.space,
  );
}

export function channelGradient(color: Color, spec: ChannelSpec, direction: string): string {
  const count = spec.unit === "°" ? 13 : spec.index === 3 ? 2 : 5;
  const stops = Array.from({ length: count }, (_, at) => {
    const stop = withChannel(color, spec, (spec.max * at) / (count - 1));
    return cssOf(spec.index === 3 ? stop : { space: stop.space, coords: stop.coords, alpha: 1 });
  });
  return `linear-gradient(${direction}, ${stops.join(", ")})`;
}

export function areaGradient(
  color: Color,
  x: ColorChannel,
  y: ColorChannel,
  rtl: boolean,
): string | undefined {
  const isHsvArea = color.space === "hsv" && x === "saturation" && y === "brightness";
  const isHslArea = color.space === "hsl" && x === "saturation" && y === "lightness";
  if (!isHsvArea && !isHslArea) return undefined;
  const hue = Math.round((color.coords[0] ?? 0) * 100) / 100;
  const across = rtl ? "to left" : "to right";
  if (isHsvArea) {
    return `linear-gradient(to top, #000, transparent), linear-gradient(${across}, #fff, hsl(${hue} 100% 50%))`;
  }
  return `linear-gradient(to top, #000, transparent, #fff), linear-gradient(${across}, hsl(${hue} 0% 50%), hsl(${hue} 100% 50%))`;
}

const HUE_NAMES: readonly (readonly [number, string])[] = [
  [20, "pink"],
  [45, "red"],
  [70, "orange"],
  [110, "yellow"],
  [135, "lime"],
  [170, "green"],
  [215, "cyan"],
  [270, "blue"],
  [320, "purple"],
  [350, "magenta"],
  [360, "pink"],
];

export function describeColor(color: Color): string {
  if (color.alpha === 0) return "transparent";
  const [rawL, rawC, rawH] = convertColor(color, "oklch").coords;
  const lightness = rawL ?? 0;
  const chroma = rawC ?? 0;
  const angle = normalizeHue(rawH ?? 0);
  const opacity = color.alpha < 1 ? `, ${Math.round(color.alpha * 100)}% opaque` : "";
  if (chroma < 0.02) {
    const extreme = lightness < 0.15 ? "black" : lightness > 0.97 ? "white" : undefined;
    if (extreme !== undefined) return extreme + opacity;
  }
  const tone = lightness < 0.45 ? "dark " : lightness > 0.82 ? "light " : "";
  const strength =
    chroma < 0.02 ? "" : chroma < 0.08 ? "grayish " : chroma > 0.2 ? "vivid " : "";
  const name =
    chroma < 0.02
      ? "gray"
      : (HUE_NAMES.find(([end]) => angle < end)?.[1] ?? "pink");
  return `${tone}${strength}${name}${opacity}`;
}

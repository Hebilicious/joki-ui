/* CSS Color 4 parser for hex, named colors, transparent, functional syntaxes, and color().

   Follows ui-sdk's color parser (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/color/parse.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { normalizeHue, type Color, type ColorSpace } from "./color-convert.js";
import { namedColors } from "./color-names.js";

type ChannelParser =
  | { readonly number: number; readonly percent: number; readonly min?: number; readonly max?: number }
  | "hue";

interface FunctionDefinition {
  readonly space: ColorSpace;
  readonly channels: readonly [ChannelParser, ChannelParser, ChannelParser];
}

const RGB_CHANNEL: ChannelParser = { number: 1 / 255, percent: 1, min: 0, max: 1 };
const PERCENT_CHANNEL: ChannelParser = { number: 1, percent: 100 };
const UNIT_CHANNEL: ChannelParser = { number: 1, percent: 1 };
const ALPHA_CHANNEL: ChannelParser = { number: 1, percent: 1, min: 0, max: 1 };

const FUNCTION_SPECS: Record<string, FunctionDefinition> = {
  rgb: { space: "srgb", channels: [RGB_CHANNEL, RGB_CHANNEL, RGB_CHANNEL] },
  hsl: {
    space: "hsl",
    channels: ["hue", { number: 1, percent: 100, min: 0 }, PERCENT_CHANNEL],
  },
  hwb: { space: "hwb", channels: ["hue", PERCENT_CHANNEL, PERCENT_CHANNEL] },
  lab: {
    space: "lab",
    channels: [
      { number: 1, percent: 100, min: 0, max: 100 },
      { number: 1, percent: 125 },
      { number: 1, percent: 125 },
    ],
  },
  lch: {
    space: "lch",
    channels: [
      { number: 1, percent: 100, min: 0, max: 100 },
      { number: 1, percent: 150, min: 0 },
      "hue",
    ],
  },
  oklab: {
    space: "oklab",
    channels: [
      { number: 1, percent: 1, min: 0, max: 1 },
      { number: 1, percent: 0.4 },
      { number: 1, percent: 0.4 },
    ],
  },
  oklch: {
    space: "oklch",
    channels: [
      { number: 1, percent: 1, min: 0, max: 1 },
      { number: 1, percent: 0.4, min: 0 },
      "hue",
    ],
  },
};

function predefinedSpace(name: string): ColorSpace | undefined {
  switch (name) {
    case "srgb":
      return "srgb";
    case "srgb-linear":
      return "srgb-linear";
    case "display-p3":
      return "display-p3";
    case "xyz":
    case "xyz-d65":
      return "xyz-d65";
    case "xyz-d50":
      return "xyz-d50";
    default:
      return undefined;
  }
}

function angleMultiplier(suffix: string): number | undefined {
  switch (suffix) {
    case "":
    case "deg":
      return 1;
    case "grad":
      return 0.9;
    case "rad":
      return 180 / Math.PI;
    case "turn":
      return 360;
    default:
      return undefined;
  }
}

const TOKEN_PATTERN = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(%|deg|grad|rad|turn)?$/;
const HEX_PATTERN = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/;
const CALL_PATTERN = /^([a-z]+)\((.*)\)$/s;
const WORD_PATTERN = /^[a-z]+$/;

function readChannel(text: string, channel: ChannelParser): number | null | undefined {
  if (text === "none") return null;
  const match = TOKEN_PATTERN.exec(text);
  if (!match) return undefined;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return undefined;
  const suffix = match[2] ?? "";
  if (channel === "hue") {
    const scale = angleMultiplier(suffix);
    if (scale === undefined) return undefined;
    const degrees = value * scale;
    return Number.isFinite(degrees) ? normalizeHue(degrees) : undefined;
  }
  if (suffix !== "" && suffix !== "%") return undefined;
  const scaled = suffix === "%" ? (value / 100) * channel.percent : value * channel.number;
  if (!Number.isFinite(scaled)) return undefined;
  return Math.min(channel.max ?? Infinity, Math.max(channel.min ?? -Infinity, scaled));
}

function readChannels(
  texts: readonly string[],
  channels: readonly [ChannelParser, ChannelParser, ChannelParser],
  alphaText: string | undefined,
  space: ColorSpace,
): Color | null {
  if (texts.length !== 3) return null;
  const c0 = readChannel(texts[0] ?? "", channels[0]);
  const c1 = readChannel(texts[1] ?? "", channels[1]);
  const c2 = readChannel(texts[2] ?? "", channels[2]);
  const opacity = alphaText === undefined ? 1 : readChannel(alphaText, ALPHA_CHANNEL);
  if (c0 === undefined || c1 === undefined || c2 === undefined || opacity === undefined) {
    return null;
  }
  return { space, coords: [c0, c1, c2], alpha: opacity ?? 0 };
}

function parseHex(digits: string): Color {
  const full = digits.length < 5 ? [...digits].map((digit) => digit + digit).join("") : digits;
  const red = parseInt(full.slice(0, 2), 16) / 255;
  const green = parseInt(full.slice(2, 4), 16) / 255;
  const blue = parseInt(full.slice(4, 6), 16) / 255;
  const alpha = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
  return { space: "srgb", coords: [red, green, blue], alpha };
}

function parseFunction(name: string, body: string): Color | null {
  if (name === "color") {
    const slashParts = body.split("/").map((part) => part.trim());
    if (slashParts.length > 2) return null;
    const tokens = (slashParts[0] ?? "").split(/\s+/);
    const space = predefinedSpace(tokens[0] ?? "");
    if (!space) return null;
    return readChannels(tokens.slice(1), [UNIT_CHANNEL, UNIT_CHANNEL, UNIT_CHANNEL], slashParts[1], space);
  }
  const canonical = name === "rgba" || name === "hsla" ? name.slice(0, 3) : name;
  if (!Object.hasOwn(FUNCTION_SPECS, canonical)) return null;
  const definition = FUNCTION_SPECS[canonical];
  if (!definition) return null;
  if (body.includes(",")) {
    if (definition.space !== "srgb" && definition.space !== "hsl") return null;
    const parts = body.split(",").map((part) => part.trim());
    if (parts.length < 3 || parts.length > 4 || parts.includes("none")) return null;
    const channelTexts = parts.slice(0, 3);
    if (definition.space === "srgb") {
      const percentCount = channelTexts.filter((part) => part.endsWith("%")).length;
      if (percentCount !== 0 && percentCount !== 3) return null;
    } else if (!channelTexts[1]?.endsWith("%") || !channelTexts[2]?.endsWith("%")) {
      return null;
    }
    return readChannels(channelTexts, definition.channels, parts[3], definition.space);
  }
  const slashParts = body.split("/").map((part) => part.trim());
  if (slashParts.length > 2) return null;
  return readChannels(
    (slashParts[0] ?? "").split(/\s+/),
    definition.channels,
    slashParts[1],
    definition.space,
  );
}

/** Parses a CSS Color 4 string while keeping its original space, or returns `null` when invalid. */
export function parseColor(text: string): Color | null {
  const value = text.trim().toLowerCase();
  if (value === "transparent") {
    return { space: "srgb", coords: [0, 0, 0], alpha: 0 };
  }
  const hex = HEX_PATTERN.exec(value);
  if (hex?.[1] !== undefined) {
    return parseHex(hex[1]);
  }
  const call = CALL_PATTERN.exec(value);
  if (call?.[1] !== undefined && call[2] !== undefined) {
    return parseFunction(call[1], call[2].trim());
  }
  if (!WORD_PATTERN.test(value)) return null;
  const namedIndex = namedColors.indexOf(` ${value}:`);
  if (namedIndex === -1) return null;
  return parseHex(namedColors.slice(namedIndex + value.length + 2, namedIndex + value.length + 8));
}

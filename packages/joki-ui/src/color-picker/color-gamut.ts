/* CSS Color 4 gamut membership and OKLCH chroma binary-search gamut mapping with local MINDE.

   Follows ui-sdk's gamut mapper (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/color/gamut.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { clamp } from "../shared/gauge.js";
import { colorDistance } from "./color-compare.js";
import { convertColor, type Color } from "./color-convert.js";

/** Target display gamut: standard `"srgb"` or wide-gamut `"p3"` (`display-p3`). */
export type ColorGamut = "srgb" | "p3";

const GAMUT_TOLERANCE = 0.000075;
const JUST_NOTICEABLE = 0.02;

function gamutSpace(gamut: ColorGamut): "srgb" | "display-p3" {
  return gamut === "p3" ? "display-p3" : "srgb";
}

function clipColor(color: Color): Color {
  return {
    space: color.space,
    coords: [
      clamp(color.coords[0] ?? 0, 0, 1),
      clamp(color.coords[1] ?? 0, 0, 1),
      clamp(color.coords[2] ?? 0, 0, 1),
    ],
    alpha: color.alpha,
  };
}

/** Returns whether a color lies inside `gamut` (within round-trip tolerance). */
export function isInGamut(color: Color, gamut: ColorGamut = "srgb"): boolean {
  const [c0, c1, c2] = convertColor(color, gamutSpace(gamut)).coords;
  return (
    (c0 ?? 0) >= -GAMUT_TOLERANCE &&
    (c0 ?? 0) <= 1 + GAMUT_TOLERANCE &&
    (c1 ?? 0) >= -GAMUT_TOLERANCE &&
    (c1 ?? 0) <= 1 + GAMUT_TOLERANCE &&
    (c2 ?? 0) >= -GAMUT_TOLERANCE &&
    (c2 ?? 0) <= 1 + GAMUT_TOLERANCE
  );
}

function mapToGamut(color: Color, gamut: ColorGamut): Color {
  const space = gamutSpace(gamut);
  const origin = convertColor(color, "oklch");
  const [lightness, chroma, hue] = origin.coords;
  if ((lightness ?? 0) >= 1) return { space, coords: [1, 1, 1], alpha: color.alpha };
  if ((lightness ?? 0) <= 0) return { space, coords: [0, 0, 0], alpha: color.alpha };

  let clipped = clipColor(convertColor(origin, space));
  if (colorDistance(clipped, origin) < JUST_NOTICEABLE) return clipped;

  let min = 0;
  let max = chroma ?? 0;
  let minInGamut = true;
  while (max - min > 0.0001) {
    const middle = (min + max) / 2;
    const current: Color = { space: "oklch", coords: [lightness, middle, hue], alpha: origin.alpha };
    if (minInGamut && isInGamut(current, gamut)) {
      min = middle;
      continue;
    }
    clipped = clipColor(convertColor(current, space));
    const distance = colorDistance(clipped, current);
    if (distance >= JUST_NOTICEABLE) {
      max = middle;
    } else if (JUST_NOTICEABLE - distance < 0.0001) {
      return clipped;
    } else {
      minInGamut = false;
      min = middle;
    }
  }
  return clipped;
}

/** Maps an out-of-gamut color into `gamut` in its original space via CSS Color 4 OKLCH chroma search. */
export function toGamut(color: Color, gamut: ColorGamut = "srgb"): Color {
  if (isInGamut(color, gamut)) return color;
  return convertColor(mapToGamut(color, gamut), color.space);
}

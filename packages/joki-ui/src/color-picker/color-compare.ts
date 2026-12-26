/* Perceptual color distance (ΔEOK in Oklab) and WCAG 2 contrast ratio.

   Follows ui-sdk's color comparison helpers (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/color/compare.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { clamp } from "../shared/gauge.js";
import { convertColor, type Color } from "./color-convert.js";

/** Perceptual distance (ΔEOK) between two colors in Oklab, ignoring alpha. */
export function colorDistance(first: Color, second: Color): number {
  const [l1, a1, b1] = convertColor(first, "oklab").coords;
  const [l2, a2, b2] = convertColor(second, "oklab").coords;
  return Math.hypot((l1 ?? 0) - (l2 ?? 0), (a1 ?? 0) - (a2 ?? 0), (b1 ?? 0) - (b2 ?? 0));
}

function relativeLuminance(color: Color): number {
  return clamp(convertColor(color, "xyz-d65").coords[1] ?? 0, 0, 1);
}

/** WCAG 2 contrast ratio between two colors (`1` to `21`), ignoring alpha. */
export function contrastRatio(first: Color, second: Color): number {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/* CSS Color 4 color space representation and lineage-based conversion math.

   Follows ui-sdk's color conversion engine (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/color/convert.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

export type ColorSpace =
  | "srgb"
  | "srgb-linear"
  | "display-p3"
  | "hsl"
  | "hsv"
  | "hwb"
  | "lab"
  | "lch"
  | "oklab"
  | "oklch"
  | "xyz-d65"
  | "xyz-d50";

/** Plain color data in a named space. A `null` coordinate represents CSS `none` (e.g. an achromatic hue). */
export interface Color {
  readonly space: ColorSpace;
  readonly coords: readonly [number | null, number | null, number | null];
  readonly alpha: number;
}

type Coords = [number, number, number];
type Matrix = [Coords, Coords, Coords];
type NonRootSpace = Exclude<ColorSpace, "xyz-d65">;

interface SpaceDefinition {
  readonly base: ColorSpace;
  readonly toBase: (coords: Coords) => Coords;
  readonly fromBase: (coords: Coords) => Coords;
}

const LINEAR_SRGB_TO_XYZ: Matrix = [
  [506752 / 1228815, 87881 / 245763, 12673 / 70218],
  [87098 / 409605, 175762 / 245763, 12673 / 175545],
  [7918 / 409605, 87881 / 737289, 1001167 / 1053270],
];

const XYZ_TO_LINEAR_SRGB: Matrix = [
  [12831 / 3959, -329 / 214, -1974 / 3959],
  [-851781 / 878810, 1648619 / 878810, 36519 / 878810],
  [705 / 12673, -2585 / 12673, 705 / 667],
];

const LINEAR_P3_TO_XYZ: Matrix = [
  [608311 / 1250200, 189793 / 714400, 198249 / 1000160],
  [35783 / 156275, 247089 / 357200, 198249 / 2500400],
  [0, 32229 / 714400, 5220557 / 5000800],
];

const XYZ_TO_LINEAR_P3: Matrix = [
  [446124 / 178915, -333277 / 357830, -72051 / 178915],
  [-14852 / 17905, 63121 / 35810, 423 / 17905],
  [11844 / 330415, -50337 / 660830, 316169 / 330415],
];

const D65_TO_D50: Matrix = [
  [1.0479297925449969, 0.022946870601609652, -0.05019226628920524],
  [0.02962780877005599, 0.9904344267538799, -0.017073799063418826],
  [-0.009243040646204504, 0.015055191490298152, 0.7518742814281371],
];

const D50_TO_D65: Matrix = [
  [0.955473421488075, -0.02309845494876471, 0.06325924320057072],
  [-0.0283697093338637, 1.0099953980813041, 0.021041441191917323],
  [0.012314014864481998, -0.020507649298898964, 1.330365926242124],
];

const XYZ_TO_LMS: Matrix = [
  [0.819022437996703, 0.3619062600528904, -0.1288737815209879],
  [0.0329836539323885, 0.9292868615863434, 0.0361446663506424],
  [0.0481771893596242, 0.2642395317527308, 0.6335478284694309],
];

const LMS_TO_OKLAB: Matrix = [
  [0.210454268309314, 0.7936177747023054, -0.0040720430116193],
  [1.9779985324311684, -2.42859224204858, 0.450593709617411],
  [0.0259040424655478, 0.7827717124575296, -0.8086757548750474],
];

const OKLAB_TO_LMS: Matrix = [
  [1, 0.3963377773761749, 0.2158037573099136],
  [1, -0.1055613458156586, -0.0638541728258133],
  [1, -0.0894841775298119, -1.2914855480194092],
];

const LMS_TO_XYZ: Matrix = [
  [1.2268798758459243, -0.5578149944602171, 0.2813910456659647],
  [-0.0405757452148008, 1.112286803280317, -0.0717110580655164],
  [-0.0763729366746601, -0.4214933324022432, 1.5869240198367816],
];

const D50_WHITE: Coords = [0.3457 / 0.3585, 1, (1 - 0.3457 - 0.3585) / 0.3585];
const KAPPA = 24389 / 27;
const EPSILON = 216 / 24389;

const ACHROMATIC = { lch: 0.0015, oklch: 0.000004, rgb: 1e-7 } as const;

function multiply(matrix: Matrix, [a, b, c]: Coords): Coords {
  return [
    matrix[0][0] * a + matrix[0][1] * b + matrix[0][2] * c,
    matrix[1][0] * a + matrix[1][1] * b + matrix[1][2] * c,
    matrix[2][0] * a + matrix[2][1] * b + matrix[2][2] * c,
  ];
}

function mapCoords([a, b, c]: Coords, fn: (value: number) => number): Coords {
  return [fn(a), fn(b), fn(c)];
}

function toLinear(value: number): number {
  const size = Math.abs(value);
  return size <= 0.04045 ? value / 12.92 : Math.sign(value) * ((size + 0.055) / 1.055) ** 2.4;
}

function fromLinear(value: number): number {
  const size = Math.abs(value);
  return size > 0.0031308 ? Math.sign(value) * (1.055 * size ** (1 / 2.4) - 0.055) : 12.92 * value;
}

export function normalizeHue(hue: number): number {
  return ((hue % 360) + 360) % 360;
}

function rgbHue([red, green, blue]: Coords, max: number, delta: number): number {
  if (delta < ACHROMATIC.rgb) return Number.NaN;
  if (max === red) return 60 * ((green - blue) / delta + (green < blue ? 6 : 0));
  if (max === green) return 60 * ((blue - red) / delta + 2);
  return 60 * ((red - green) / delta + 4);
}

function srgbToHsl(rgb: Coords): Coords {
  const max = Math.max(rgb[0], rgb[1], rgb[2]);
  const min = Math.min(rgb[0], rgb[1], rgb[2]);
  const lightness = (max + min) / 2;
  let hue = rgbHue(rgb, max, max - min);
  let saturation =
    Number.isNaN(hue) || lightness === 0 || lightness === 1
      ? 0
      : (max - lightness) / Math.min(lightness, 1 - lightness);
  if (saturation < 0) {
    hue += 180;
    saturation = -saturation;
  }
  return [normalizeHue(hue), saturation * 100, lightness * 100];
}

function hslToSrgb([hue, saturation, lightness]: Coords): Coords {
  const h = normalizeHue(hue);
  const s = saturation / 100;
  const l = lightness / 100;
  const channel = (n: number): number => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)];
}

function srgbToHsv(rgb: Coords): Coords {
  const max = Math.max(rgb[0], rgb[1], rgb[2]);
  const delta = max - Math.min(rgb[0], rgb[1], rgb[2]);
  const hue = rgbHue(rgb, max, delta);
  return [normalizeHue(hue), Number.isNaN(hue) || max === 0 ? 0 : (delta / max) * 100, max * 100];
}

function hsvToSrgb([hue, saturation, value]: Coords): Coords {
  const h = normalizeHue(hue);
  const s = saturation / 100;
  const v = value / 100;
  const channel = (n: number): number => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [channel(5), channel(3), channel(1)];
}

function hsvToHwb([hue, saturation, value]: Coords): Coords {
  return [hue, (100 - saturation) * (value / 100), 100 - value];
}

function hwbToHsv([hue, whiteness, blackness]: Coords): Coords {
  const total = whiteness + blackness;
  if (total >= 100) {
    return [hue, 0, (whiteness / total) * 100];
  }
  const value = 100 - blackness;
  return [hue, value === 0 ? 0 : (1 - whiteness / value) * 100, value];
}

function labTransfer(value: number, white: number): number {
  const scaled = value / white;
  return scaled > EPSILON ? Math.cbrt(scaled) : (KAPPA * scaled + 16) / 116;
}

function xyzToLab([x, y, z]: Coords): Coords {
  const fx = labTransfer(x, D50_WHITE[0]);
  const fy = labTransfer(y, D50_WHITE[1]);
  const fz = labTransfer(z, D50_WHITE[2]);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function labToXyz([lightness, a, b]: Coords): Coords {
  const y = (lightness + 16) / 116;
  const x = a / 500 + y;
  const z = y - b / 200;
  return [
    (x ** 3 > EPSILON ? x ** 3 : (116 * x - 16) / KAPPA) * D50_WHITE[0],
    (lightness > KAPPA * EPSILON ? y ** 3 : lightness / KAPPA) * D50_WHITE[1],
    (z ** 3 > EPSILON ? z ** 3 : (116 * z - 16) / KAPPA) * D50_WHITE[2],
  ];
}

function toPolar(threshold: number): (coords: Coords) => Coords {
  return ([lightness, a, b]: Coords): Coords => {
    const chroma = Math.hypot(a, b);
    const hue = chroma < threshold ? Number.NaN : normalizeHue((Math.atan2(b, a) * 180) / Math.PI);
    return [lightness, chroma, hue];
  };
}

function fromPolar([lightness, chroma, hue]: Coords): Coords {
  const angle = ((Number.isNaN(hue) ? 0 : hue) * Math.PI) / 180;
  return [lightness, chroma * Math.cos(angle), chroma * Math.sin(angle)];
}

const spaces: Record<NonRootSpace, SpaceDefinition> = {
  "xyz-d50": {
    base: "xyz-d65",
    toBase: (xyz) => multiply(D50_TO_D65, xyz),
    fromBase: (xyz) => multiply(D65_TO_D50, xyz),
  },
  "srgb-linear": {
    base: "xyz-d65",
    toBase: (rgb) => multiply(LINEAR_SRGB_TO_XYZ, rgb),
    fromBase: (xyz) => multiply(XYZ_TO_LINEAR_SRGB, xyz),
  },
  srgb: {
    base: "srgb-linear",
    toBase: (rgb) => mapCoords(rgb, toLinear),
    fromBase: (rgb) => mapCoords(rgb, fromLinear),
  },
  "display-p3": {
    base: "xyz-d65",
    toBase: (rgb) => multiply(LINEAR_P3_TO_XYZ, mapCoords(rgb, toLinear)),
    fromBase: (xyz) => mapCoords(multiply(XYZ_TO_LINEAR_P3, xyz), fromLinear),
  },
  hsl: { base: "srgb", toBase: hslToSrgb, fromBase: srgbToHsl },
  hsv: { base: "srgb", toBase: hsvToSrgb, fromBase: srgbToHsv },
  hwb: { base: "hsv", toBase: hwbToHsv, fromBase: hsvToHwb },
  lab: { base: "xyz-d50", toBase: labToXyz, fromBase: xyzToLab },
  lch: { base: "lab", toBase: fromPolar, fromBase: toPolar(ACHROMATIC.lch) },
  oklab: {
    base: "xyz-d65",
    toBase: (lab) => multiply(LMS_TO_XYZ, mapCoords(multiply(OKLAB_TO_LMS, lab), (value) => value ** 3)),
    fromBase: (xyz) => multiply(LMS_TO_OKLAB, mapCoords(multiply(XYZ_TO_LMS, xyz), Math.cbrt)),
  },
  oklch: { base: "oklab", toBase: fromPolar, fromBase: toPolar(ACHROMATIC.oklch) },
};

function lineage(space: ColorSpace): ColorSpace[] {
  const path: ColorSpace[] = [space];
  let current: ColorSpace = space;
  while (current !== "xyz-d65") {
    current = spaces[current].base;
    path.push(current);
  }
  return path;
}

/** Converts a color into another space; missing channels count as `0`, and achromatic hues return `null`. */
export function convertColor(color: Color, space: ColorSpace): Color {
  if (color.space === space) return color;
  const from = lineage(color.space);
  const to = lineage(space);
  const meeting = from.find((step) => to.includes(step)) ?? "xyz-d65";
  let coords: Coords = [color.coords[0] ?? 0, color.coords[1] ?? 0, color.coords[2] ?? 0];
  for (const step of from.slice(0, from.indexOf(meeting))) {
    if (step !== "xyz-d65") coords = spaces[step].toBase(coords);
  }
  for (const step of to.slice(0, to.indexOf(meeting)).reverse()) {
    if (step !== "xyz-d65") coords = spaces[step].fromBase(coords);
  }
  return {
    space,
    coords: [
      Number.isNaN(coords[0]) ? null : coords[0],
      Number.isNaN(coords[1]) ? null : coords[1],
      Number.isNaN(coords[2]) ? null : coords[2],
    ],
    alpha: color.alpha,
  };
}

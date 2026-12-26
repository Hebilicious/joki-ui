import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";

import {
  colorDistance,
  contrastRatio,
  convertColor,
  formatColor,
  isInGamut,
  mixColor,
  parseColor,
  toGamut,
  type Color,
  type ColorFormat,
  type ColorGamut,
  type ColorSpace,
} from "../../src/index.js";
import {
  areaGradient,
  black,
  channelGradient,
  channelOf,
  channelText,
  colorIn,
  defaultAxes,
  describeColor,
  inSpace,
  readChannel,
  shown,
  snapChannelValue,
  spaceOf,
  withChannel,
} from "../../src/color-picker/color-picker-channels.js";

const ALL_SPACES: readonly ColorSpace[] = [
  "srgb",
  "srgb-linear",
  "display-p3",
  "hsl",
  "hsv",
  "hwb",
  "lab",
  "lch",
  "oklab",
  "oklch",
  "xyz-d65",
  "xyz-d50",
];

const ALL_FORMATS: readonly ColorFormat[] = [
  "hex",
  "srgb",
  "srgb-linear",
  "display-p3",
  "hsl",
  "hwb",
  "lab",
  "lch",
  "oklab",
  "oklch",
  "xyz-d65",
  "xyz-d50",
];

function color(text: string): Color {
  const parsed = parseColor(text);
  if (!parsed) throw new Error(`${text} is not a valid color`);
  return parsed;
}

function coordsOf(text: string, space: ColorSpace): Color["coords"] {
  return convertColor(color(text), space).coords;
}

function expectCoords(
  coords: Color["coords"],
  expected: readonly [number | null, number | null, number | null],
  digits = 4,
): void {
  coords.forEach((value, index) => {
    const target = expected[index];
    if (target === null) {
      expect(value).toBeNull();
    } else {
      expect(value).toBeCloseTo(target ?? 0, digits);
    }
  });
}

describe("parsing", () => {
  test("reads hex in every length", () => {
    expect(color("#f00")).toEqual({ space: "srgb", coords: [1, 0, 0], alpha: 1 });
    expect(color("#ff000080").alpha).toBeCloseTo(0.502, 3);
    expect(color("#F0F8").coords).toEqual([1, 0, 1]);
    expect(parseColor("#12")).toBeNull();
    expect(parseColor("#12345")).toBeNull();
  });

  test("reads named colors and transparent, in any case", () => {
    expect(color("RebeccaPurple")).toEqual({ space: "srgb", coords: [0.4, 0.2, 0.6], alpha: 1 });
    expect(color("transparent")).toEqual({ space: "srgb", coords: [0, 0, 0], alpha: 0 });
    expect(parseColor("currentcolor")).toBeNull();
    expect(parseColor("constructor")).toBeNull();
  });

  test("reads modern and legacy rgb() and hsl(), including multiline whitespace", () => {
    expect(color("rgb(255 0 0 / 50%)")).toEqual({ space: "srgb", coords: [1, 0, 0], alpha: 0.5 });
    expect(color("rgba(255, 0, 0, 0.5)")).toEqual({ space: "srgb", coords: [1, 0, 0], alpha: 0.5 });
    expect(color("rgb(100% 50% 0%)").coords).toEqual([1, 0.5, 0]);
    expect(color("rgb(255\n  0\n  128 / 0.5)")).toEqual({
      space: "srgb",
      coords: [1, 0, 128 / 255],
      alpha: 0.5,
    });
    expect(color("hsl(120deg 50% 25%)")).toEqual({ space: "hsl", coords: [120, 50, 25], alpha: 1 });
    expect(color("hsla(0.5turn, 50%, 25%, 1)").coords).toEqual([180, 50, 25]);
    expect(color("hsl(200grad 50% 50%)").coords[0]).toBeCloseTo(180, 6);
  });

  test("keeps the space a color is written in", () => {
    expect(color("hwb(200 10% 20%)").space).toBe("hwb");
    expect(color("lab(50% 50% -50%)")).toEqual({ space: "lab", coords: [50, 62.5, -62.5], alpha: 1 });
    expect(color("lch(50% 50% 180deg)")).toEqual({ space: "lch", coords: [50, 75, 180], alpha: 1 });
    expect(color("oklab(50% 50% -50%)")).toEqual({ space: "oklab", coords: [0.5, 0.2, -0.2], alpha: 1 });
    expect(color("oklch(70% 50% 2rad)").coords[0]).toBe(0.7);
    expect(color("oklch(70% 50% 2rad)").coords[1]).toBe(0.2);
    expect(color("color(display-p3 1 0 0)").space).toBe("display-p3");
    expect(color("color(srgb-linear 0.5 0.5 0.5)").space).toBe("srgb-linear");
    expect(color("color(xyz 0.5 0.5 0.5)").space).toBe("xyz-d65");
    expect(color("color(xyz-d50 0.5 0.5 0.5)").space).toBe("xyz-d50");
  });

  test("reads none as a missing channel", () => {
    expect(color("oklch(0.7 0.1 none)").coords).toEqual([0.7, 0.1, null]);
    expect(color("rgb(255 0 0 / none)").alpha).toBe(0);
    expect(parseColor("rgb(none, 0, 0)")).toBeNull();
  });

  test("clamps where CSS clamps", () => {
    expect(color("rgb(300 -20 0 / 2)")).toEqual({ space: "srgb", coords: [1, 0, 0], alpha: 1 });
    expect(color("oklch(1.5 -0.1 0)").coords).toEqual([1, 0, 0]);
    expect(color("color(display-p3 1.2 0 0)").coords[0]).toBe(1.2);
  });

  test("returns null for text that isn't a color", () => {
    for (const text of [
      "",
      "red blue",
      "rgb(1 2)",
      "rgb(255 0 0 /)",
      "rgb(255, 0, 0,)",
      "rgb(100%, 0, 0)",
      "hsl(10% 50% 50%)",
      "hsl(120, 50, 25)",
      "hsl(1e308turn 50% 50%)",
      "lab(50 1deg 0)",
      "lab(50, 10, 10)",
      "lab(50 1.5e308% 0)",
      "oklch(0.5 0.1 1 / 1 / 1)",
      "oklch(0.5 0.1 1e999)",
      "color(unknown 1 0 0)",
      "color(srgb 1 0 0 / 1 / 1)",
    ]) {
      expect(parseColor(text)).toBeNull();
    }
  });

  test("rejects a long number with a bad suffix without backtracking", () => {
    expect(parseColor(`rgb(${"1".repeat(50_000)}x 0 0)`)).toBeNull();
    expect(parseColor(`rgb(${"1".repeat(50_000)}.${"1".repeat(50_000)}x 0 0)`)).toBeNull();
  });

  test("never throws and always produces finite coordinates for structured and arbitrary inputs", () => {
    const token = fc.oneof(
      fc.constantFrom("none", "0", "-0", "1e308", "-1e308", "1e999", "50%", "180deg", "0.5turn", "2rad", "1px"),
      fc.double({ min: -1e308, max: 1e308, noNaN: true }).map((n) => `${n}`),
      fc.double({ min: -1e308, max: 1e308, noNaN: true }).map((n) => `${n}turn`),
      fc.double({ min: -1e308, max: 1e308, noNaN: true }).map((n) => `${n}%`),
    );
    const structured = fc
      .tuple(
        fc.constantFrom("rgb", "rgba", "hsl", "hsla", "hwb", "lab", "lch", "oklab", "oklch", "color"),
        fc.constantFrom("", "srgb ", "display-p3 ", "xyz ", "unknown "),
        token,
        token,
        token,
        fc.constantFrom(" ", ", ", "\n"),
        fc.option(token, { nil: undefined }),
      )
      .map(([fn, prefix, a, b, c, sep, alpha]) => {
        const body = `${fn === "color" ? prefix : ""}${a}${sep}${b}${sep}${c}`;
        const withAlpha = alpha === undefined ? body : sep === ", " ? `${body}, ${alpha}` : `${body} / ${alpha}`;
        return `${fn}(${withAlpha})`;
      });
    fc.assert(
      fc.property(fc.oneof(structured, fc.string()), (input) => {
        const parsed = parseColor(input);
        if (parsed === null) return;
        expect(ALL_SPACES).toContain(parsed.space);
        expect(Number.isFinite(parsed.alpha)).toBe(true);
        expect(parsed.alpha).toBeGreaterThanOrEqual(0);
        expect(parsed.alpha).toBeLessThanOrEqual(1);
        for (const coord of parsed.coords) {
          if (coord !== null) expect(Number.isFinite(coord)).toBe(true);
        }
      }),
      { numRuns: 300 },
    );
  });
});

describe("converting", () => {
  test("matches CSS Color 4 for sRGB red", () => {
    expectCoords(coordsOf("red", "oklab"), [0.62796, 0.22486, 0.12585]);
    expectCoords(coordsOf("red", "oklch"), [0.62796, 0.25768, 29.2339], 3);
    expectCoords(coordsOf("red", "lab"), [54.2905, 80.8049, 69.891], 3);
    expectCoords(coordsOf("red", "lch"), [54.2905, 106.8372, 40.8577], 3);
    expectCoords(coordsOf("red", "display-p3"), [0.91749, 0.20029, 0.13856]);
    expectCoords(coordsOf("red", "xyz-d65"), [0.41239, 0.21264, 0.01933]);
  });

  test("goes through HSL, HSV and HWB", () => {
    expectCoords(coordsOf("#7654cd", "hsl"), [256.8595, 54.7511, 56.6667]);
    expectCoords(coordsOf("#7654cd", "hsv"), [256.8595, 59.0244, 80.3922]);
    expectCoords(coordsOf("#7654cd", "hwb"), [256.8595, 32.9412, 19.6078]);
    expect(formatColor(convertColor(color("hwb(256.8595 32.9412% 19.6078%)"), "srgb"), "hex")).toBe(
      "#7654cd",
    );
  });

  test("round-trips through every space", () => {
    const start = color("#7654cd");
    for (const space of ALL_SPACES) {
      expectCoords(convertColor(convertColor(start, space), "srgb").coords, start.coords, 6);
    }
  });

  test("round-trips arbitrary sRGB colors through all 12 spaces", () => {
    const unit = fc.double({ min: 0, max: 1, noNaN: true });
    fc.assert(
      fc.property(unit, unit, unit, unit, fc.constantFrom(...ALL_SPACES), (r, g, b, alpha, space) => {
        const source: Color = { space: "srgb", coords: [r, g, b], alpha };
        const roundTrip = convertColor(convertColor(source, space), "srgb");
        expect(roundTrip.alpha).toBe(alpha);
        expectCoords(roundTrip.coords, [r, g, b], 5);
      }),
      { numRuns: 200 },
    );
  });

  test("keeps an out-of-gamut color through HSL", () => {
    const light: Color = { space: "srgb", coords: [1.2, 1.1, 1], alpha: 1 };
    expectCoords(convertColor(convertColor(light, "hsl"), "srgb").coords, light.coords, 6);
  });

  test("marks the hue of a grey as missing", () => {
    expect(coordsOf("white", "oklch")[2]).toBeNull();
    expect(coordsOf("#808080", "hsl")[0]).toBeNull();
    expect(coordsOf("black", "lch")[2]).toBeNull();
  });

  test("counts a missing channel as 0", () => {
    expectCoords(coordsOf("oklch(0.7 none 120)", "srgb"), coordsOf("oklch(0.7 0 0)", "srgb"));
  });

  test("returns the color itself in its own space, and keeps its alpha", () => {
    const red = color("rgb(255 0 0 / 0.5)");
    expect(convertColor(red, "srgb")).toBe(red);
    expect(convertColor(red, "oklch").alpha).toBe(0.5);
  });
});

describe("formatting", () => {
  test("writes each space in its CSS syntax", () => {
    const red = color("red");
    expect(formatColor(red)).toBe("rgb(255 0 0)");
    expect(formatColor(red, "hex")).toBe("#ff0000");
    expect(formatColor(red, "hsl")).toBe("hsl(0 100% 50%)");
    expect(formatColor(red, "oklch")).toBe("oklch(0.628 0.2577 29.23)");
    expect(formatColor(red, "lab")).toBe("lab(54.29 80.8 69.89)");
    expect(formatColor(red, "display-p3")).toBe("color(display-p3 0.9175 0.2003 0.1386)");
  });

  test("writes alpha after a slash, and in hex as a fourth byte", () => {
    expect(formatColor(color("rgb(255 0 0 / 0.5)"))).toBe("rgb(255 0 0 / 0.5)");
    expect(formatColor(color("rgb(0 0 0 / 0.5)"), "hex")).toBe("#00000080");
  });

  test("rounds to the precision and preserves none in its own space", () => {
    expect(formatColor(color("red"), "oklch", { precision: 3 })).toBe("oklch(0.63 0.26 29)");
    expect(formatColor(color("oklch(0.5 0 none)"))).toBe("oklch(0.5 0 none)");
  });

  test("writes HSV as HSL", () => {
    expect(formatColor(convertColor(color("hsl(120 50% 50%)"), "hsv"))).toBe("hsl(120 50% 50%)");
  });

  test("writes a hue lost in conversion as 0", () => {
    expect(formatColor(color("white"), "oklch")).toBe("oklch(1 0 0)");
  });

  test("clips a wide color to fit an sRGB format", () => {
    expect(formatColor(color("color(display-p3 1 0 0)"), "hex")).toBe("#ff0000");
  });

  test("parses back every formatted in-gamut color close to the original", () => {
    const unit = fc.double({ min: 0, max: 1, noNaN: true });
    fc.assert(
      fc.property(unit, unit, unit, unit, fc.constantFrom(...ALL_FORMATS), (r, g, b, alpha, format) => {
        const source: Color = { space: "srgb", coords: [r, g, b], alpha };
        const parsed = parseColor(formatColor(source, format));
        expect(parsed).not.toBeNull();
        const recovered = convertColor(parsed!, "srgb");
        expect(Math.abs((recovered.coords[0] ?? 0) - r)).toBeLessThan(0.005);
        expect(Math.abs((recovered.coords[1] ?? 0) - g)).toBeLessThan(0.005);
        expect(Math.abs((recovered.coords[2] ?? 0) - b)).toBeLessThan(0.005);
        expect(Math.abs(recovered.alpha - alpha)).toBeLessThan(0.005);
      }),
      { numRuns: 200 },
    );
  });
});

describe("gamut", () => {
  test("says which screens can show a color", () => {
    expect(isInGamut(color("red"))).toBe(true);
    expect(isInGamut(color("color(display-p3 1 0 0)"))).toBe(false);
    expect(isInGamut(color("color(display-p3 1 0 0)"), "p3")).toBe(true);
    expect(isInGamut(color("oklch(0.7 0.4 150)"), "p3")).toBe(false);
  });

  test("maps a color into the gamut, keeping its lightness and hue", () => {
    const wide = color("oklch(0.7 0.4 150)");
    for (const gamut of ["srgb", "p3"] as const) {
      const mapped = toGamut(wide, gamut);
      const [lightness, chroma, hue] = mapped.coords;
      expect(mapped.space).toBe("oklch");
      expect(isInGamut(mapped, gamut)).toBe(true);
      expect(lightness).toBeCloseTo(0.7, 1);
      expect(Math.abs((hue ?? 0) - 150)).toBeLessThan(5);
      expect(chroma ?? 0).toBeLessThan(0.3);
    }
  });

  test("leaves a color that fits as it is", () => {
    const red = color("red");
    expect(toGamut(red)).toBe(red);
  });

  test("maps colors past white and black to them", () => {
    expect(formatColor(toGamut(color("oklch(1.2 0.2 30)")), "hex")).toBe("#ffffff");
    expect(formatColor(toGamut(color("lab(0 40 40)")), "hex")).toBe("#000000");
  });

  test("always lands inside the target gamut and preserves space and alpha", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -0.2, max: 1.2, noNaN: true }),
        fc.double({ min: 0, max: 0.5, noNaN: true }),
        fc.double({ min: 0, max: 360, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.constantFrom<ColorGamut>("srgb", "p3"),
        (l, c, h, alpha, gamut) => {
          const source: Color = { space: "oklch", coords: [l, c, h], alpha };
          const mapped = toGamut(source, gamut);
          expect(mapped.space).toBe("oklch");
          expect(mapped.alpha).toBe(alpha);
          expect(isInGamut(mapped, gamut)).toBe(true);
        },
      ),
      { numRuns: 200 },
    );
  });
});

describe("comparing", () => {
  test("gives the WCAG 2 contrast ratio", () => {
    expect(contrastRatio(color("black"), color("white"))).toBeCloseTo(21, 5);
    expect(contrastRatio(color("white"), color("black"))).toBeCloseTo(21, 5);
    expect(contrastRatio(color("#777"), color("#fff"))).toBeCloseTo(4.48, 2);
    expect(contrastRatio(color("red"), color("red"))).toBe(1);
    expect(contrastRatio(color("color(xyz-d65 0 2 0)"), color("black"))).toBeCloseTo(21, 5);
  });

  test("measures how different two colors look in Oklab", () => {
    expect(colorDistance(color("red"), color("red"))).toBe(0);
    expect(colorDistance(color("red"), color("#fe0000"))).toBeLessThan(0.02);
    expect(colorDistance(color("black"), color("white"))).toBeCloseTo(1, 5);
  });

  test("satisfies symmetry and bounds for distance and contrast", () => {
    const srgb = fc.tuple(
      fc.double({ min: 0, max: 1, noNaN: true }),
      fc.double({ min: 0, max: 1, noNaN: true }),
      fc.double({ min: 0, max: 1, noNaN: true }),
    );
    fc.assert(
      fc.property(srgb, srgb, (a, b) => {
        const first: Color = { space: "srgb", coords: a, alpha: 1 };
        const second: Color = { space: "srgb", coords: b, alpha: 1 };
        const ratio = contrastRatio(first, second);
        expect(ratio).toBeCloseTo(contrastRatio(second, first), 10);
        expect(ratio).toBeGreaterThanOrEqual(1);
        expect(ratio).toBeLessThanOrEqual(21.0001);
        const dist = colorDistance(first, second);
        expect(dist).toBeCloseTo(colorDistance(second, first), 10);
        expect(dist).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 100 },
    );
  });
});

describe("mixing", () => {
  test("mixes halfway in Oklab by default, like color-mix()", () => {
    const mixed = mixColor(color("white"), color("black"));
    expect(mixed.space).toBe("oklab");
    expectCoords(mixed.coords, [0.5, 0, 0]);
    expect(formatColor(mixColor(color("red"), color("blue"), 0.25, { space: "srgb" }))).toBe(
      "rgb(191.25 0 63.75)",
    );
  });

  test("takes the shorter way around the hue wheel, or the one asked for", () => {
    const red = color("hsl(350 100% 50%)");
    const orange = color("hsl(30 100% 50%)");
    expect(mixColor(red, orange, 0.5, { space: "hsl" }).coords[0]).toBeCloseTo(10);
    expect(mixColor(red, orange, 0.5, { space: "hsl", hue: "longer" }).coords[0]).toBeCloseTo(190);
    expect(mixColor(orange, red, 0.5, { space: "hsl", hue: "increasing" }).coords[0]).toBeCloseTo(190);
    expect(mixColor(orange, red, 0.5, { space: "hsl", hue: "decreasing" }).coords[0]).toBeCloseTo(10);
  });

  test("mixes premultiplied by alpha, and a missing channel takes the other's", () => {
    const mixed = mixColor(color("rgb(255 0 0 / 0)"), color("rgb(0 0 255)"), 0.5, { space: "srgb" });
    expect(mixed.alpha).toBe(0.5);
    expectCoords(mixed.coords, [0, 0, 1]);
    expectCoords(
      mixColor(color("oklch(0.6 0 none)"), color("oklch(0.8 0.2 120)"), 0.5, { space: "oklch" }).coords,
      [0.7, 0.1, 120],
    );
    expect(
      mixColor(color("oklch(0.6 0 none)"), color("oklch(0.8 0 none)"), 0.5, { space: "oklch" }).coords[2],
    ).toBeNull();
    expectCoords(
      mixColor(color("color(display-p3 none 0 0)"), color("red"), 0.5, { space: "srgb" }).coords,
      [1, 0, 0],
    );
    expectCoords(
      mixColor(color("color(xyz-d65 none 0 0)"), color("red"), 0.5, { space: "srgb" }).coords,
      [1, 0, 0],
    );
    expectCoords(
      mixColor(color("lab(50% none none)"), color("lch(50% 60 120)"), 0.5, { space: "lch" }).coords,
      [50, 60, 120],
    );
    expect(
      mixColor(color("hsl(none 50% 50%)"), color("oklch(0.5 0.2 120)"), 0.5, { space: "oklch" }).coords[2],
    ).toBeCloseTo(120, 4);
  });
});

describe("color-picker channels", () => {
  test("resolves spaces, channel specs, default axes, and space conversions", () => {
    expect(spaceOf("oklch")).toBe("oklch");
    expect(spaceOf("unknown")).toBe("hsv");
    expect(defaultAxes.srgb).toEqual({ x: "red", y: "green", slider: "blue" });

    expect(channelOf("oklch", "chroma")).toMatchObject({
      name: "chroma",
      label: "Chroma",
      index: 1,
      max: 0.4,
      step: 0.001,
      unit: "",
    });
    expect(channelOf("srgb", "chroma").name).toBe("blue");

    expect(formatColor(black("hsv"), "hex")).toBe("#000000");

    const p3Red = color("color(display-p3 1 0 0)");
    expect(isInGamut(inSpace(p3Red, "srgb"), "srgb")).toBe(true);
    expect(isInGamut(inSpace(p3Red, "oklch"), "srgb")).toBe(false);
    expect(colorIn("not-a-color", "hsv")).toBeNull();
    expect(colorIn("#ff0000", "srgb")).toEqual({ space: "srgb", coords: [1, 0, 0], alpha: 1 });
    expect(isInGamut(shown(p3Red, "srgb"), "srgb")).toBe(true);
    expect(shown(p3Red, false)).toBe(p3Red);
  });

  test("reads, updates, formats, and snaps channel values cleanly", () => {
    const redSrgb = color("rgb(255 0 0 / 0.5)");
    const redSpec = channelOf("srgb", "red");
    const alphaSpec = channelOf("srgb", "alpha");
    expect(readChannel(redSrgb, redSpec)).toBe(255);
    expect(readChannel(redSrgb, alphaSpec)).toBe(50);

    const updatedRed = withChannel(redSrgb, redSpec, 128);
    expect(readChannel(updatedRed, redSpec)).toBe(128);
    expect(redSrgb.coords[0]).toBe(1);
    expect(withChannel(redSrgb, alphaSpec, 150).alpha).toBe(1);

    const chromaSpec = channelOf("oklch", "chroma");
    const lightnessSpec = channelOf("oklch", "lightness");
    expect(snapChannelValue(0.1 + 0.2, lightnessSpec)).toBe(0.3);
    expect(snapChannelValue(0.1236, chromaSpec)).toBe(0.124);
    expect(snapChannelValue(-5, redSpec)).toBe(0);
    expect(snapChannelValue(500, redSpec)).toBe(255);

    expect(channelText(180, channelOf("hsv", "hue"))).toBe("180°");
    expect(channelText(50.06, lightnessSpec)).toBe("50.1%");
    expect(channelText(0.25, chromaSpec)).toBe("0.25");
  });

  test("builds channel and area gradients for LTR and RTL", () => {
    const parseGradientStops = (gradient: string, expectedDirection: string): Color[] => {
      const prefix = `linear-gradient(${expectedDirection}, `;
      expect(gradient.startsWith(prefix)).toBe(true);
      expect(gradient.endsWith(")")).toBe(true);
      const stops = gradient.slice(prefix.length, -1).split(", ");
      return stops.map((stop) => color(stop));
    };

    const hsvRed = inSpace(color("rgb(255 0 0 / 0.5)"), "hsv");
    const hueStops = parseGradientStops(
      channelGradient(hsvRed, channelOf("hsv", "hue"), "to right"),
      "to right",
    );
    expect(hueStops.length).toBeGreaterThanOrEqual(7);
    expect(hueStops.every((stop) => stop.alpha === 1)).toBe(true);
    const hues = hueStops.map((stop) => Math.round(convertColor(stop, "hsl").coords[0] ?? 0));
    expect(hues[0]).toBe(0);
    expect(hues[hues.length - 1]).toBe(0);
    expect(hues).toContain(120);
    expect(hues).toContain(240);

    const alphaStops = parseGradientStops(
      channelGradient(hsvRed, channelOf("hsv", "alpha"), "to top"),
      "to top",
    );
    expect(alphaStops[0]?.alpha).toBe(0);
    expect(alphaStops[alphaStops.length - 1]?.alpha).toBe(1);

    const satStops = parseGradientStops(
      channelGradient(hsvRed, channelOf("hsv", "saturation"), "to right"),
      "to right",
    );
    expect(satStops.every((stop) => stop.alpha === 1)).toBe(true);
    expect(convertColor(satStops[0]!, "hsv").coords[1]).toBeCloseTo(0, 2);
    expect(convertColor(satStops[satStops.length - 1]!, "hsv").coords[1]).toBeCloseTo(100, 2);

    expect(areaGradient(hsvRed, "saturation", "brightness", false)).toBe(
      "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(0 100% 50%))",
    );
    expect(areaGradient(hsvRed, "saturation", "brightness", true)).toContain("to left");

    const hslBlue = inSpace(color("blue"), "hsl");
    expect(areaGradient(hslBlue, "saturation", "lightness", false)).toBe(
      "linear-gradient(to top, #000, transparent, #fff), linear-gradient(to right, hsl(240 0% 50%), hsl(240 100% 50%))",
    );
    expect(areaGradient(inSpace(color("red"), "oklch"), "chroma", "lightness", false)).toBeUndefined();
    expect(areaGradient(hsvRed, "hue", "brightness", false)).toBeUndefined();
  });

  test("describes colors in plain English for assistive technology", () => {
    expect(describeColor(color("transparent"))).toBe("transparent");
    expect(describeColor(color("black"))).toBe("black");
    expect(describeColor(color("white"))).toBe("white");
    expect(describeColor(color("#808080"))).toBe("gray");
    expect(describeColor(color("rgb(255 0 0 / 0.5)"))).toBe("vivid red, 50% opaque");
    expect(describeColor(color("rgb(0 0 180)"))).toBe("dark vivid blue");
    expect(describeColor(color("#f5f5dc"))).toBe("light grayish yellow");
    expect(describeColor(color("rgb(255 255 255 / 0.25)"))).toBe("white, 25% opaque");
  });
});

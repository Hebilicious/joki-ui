import { describe, expect, test } from "vite-plus/test";

import {
  clamp,
  finite,
  formatGaugeValue,
  gaugeAria,
  gaugeIndicatorStyle,
  gaugeSettings,
  percentBetween,
  roundPercent,
  toLocale,
} from "../../src/shared/gauge.js";

describe("gauge helpers", () => {
  test("normalizes bounds and clamps values and percentages", () => {
    expect(finite(Number.NaN, 0)).toBe(0);
    expect(finite(Number.POSITIVE_INFINITY, 100)).toBe(100);
    expect(clamp(150, 0, 100)).toBe(100);
    expect(clamp(-10, 0, 100)).toBe(0);

    expect(gaugeSettings({ min: 50, max: 20 })).toMatchObject({ min: 50, max: 50 });
    expect(percentBetween(40, 20, 60)).toBe(50);
    expect(percentBetween(50, 50, 50)).toBe(100);
    expect(percentBetween(49, 50, 50)).toBe(0);
    expect(roundPercent(33.3333333)).toBe(33.3333);
  });

  test("formats percent, unit, and custom formatter values and builds ARIA attributes", () => {
    const percentSettings = gaugeSettings({ min: 0, max: 200, locale: "en-US" });
    expect(formatGaugeValue(50, percentSettings)).toBe("25%");
    expect(formatGaugeValue(null, percentSettings)).toBe("");
    expect(gaugeAria(50, percentSettings)).toEqual({
      "aria-valuemin": "0",
      "aria-valuemax": "200",
      "aria-valuenow": "50",
      "aria-valuetext": "25%",
    });
    expect(gaugeAria(null, percentSettings)).toEqual({
      "aria-valuemin": "0",
      "aria-valuemax": "200",
      "aria-valuenow": undefined,
      "aria-valuetext": undefined,
    });

    const unitSettings = gaugeSettings({
      min: 0,
      max: 100,
      locale: "en-US",
      format: { style: "unit", unit: "megabyte" },
    });
    expect(formatGaugeValue(12, unitSettings)).toBe("12 MB");

    const customSettings = gaugeSettings({
      min: 0,
      max: 10,
      format: (value) => `${value} items`,
    });
    expect(formatGaugeValue(4, customSettings)).toBe("4 items");
  });

  test("canonicalizes locales and derives indicator styles", () => {
    expect(toLocale("fr_FR.UTF-8")).toBe("fr-FR");
    expect(toLocale("not_a_valid_locale_tag_123456789")).toBeUndefined();
    expect(gaugeIndicatorStyle(null)).toBeUndefined();
    expect(gaugeIndicatorStyle(42.5)).toEqual({ "inset-inline-start": "0", width: "42.5%" });
  });
});

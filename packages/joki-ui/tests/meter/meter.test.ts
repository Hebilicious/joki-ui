import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import JokiMeterIndicator from "../../src/meter/JokiMeterIndicator.vue";
import JokiMeterLabel from "../../src/meter/JokiMeterLabel.vue";
import JokiMeterTrack from "../../src/meter/JokiMeterTrack.vue";
import JokiMeterValue from "../../src/meter/JokiMeterValue.vue";
import type { MeterLabelDetails } from "../../src/meter/use-joki-meter.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import StorageMeter from "./fixtures/StorageMeter.vue";

const meter = (name = "Storage") => screen.getByRole("meter", { name });
const part = (selector: string) => document.querySelector<HTMLElement>(selector)!;

describe("JokiMeter", () => {
  test("a meter is named by its label, renders its formatted value hidden from AT, and sizes its indicator", () => {
    render(StorageMeter, { props: { value: 60 } });
    const el = meter("Storage");
    expect(el.getAttribute("aria-valuemin")).toBe("0");
    expect(el.getAttribute("aria-valuemax")).toBe("100");
    expect(el.getAttribute("aria-valuenow")).toBe("60");
    expect(el.getAttribute("aria-valuetext")).toBe("60%");
    expect(el.style.getPropertyValue("--joki-meter-percent")).toBe("60%");
    expect(el.getAttribute("aria-labelledby")).toBe(part(".storage-label").id);

    const value = part(".storage-value");
    expect(value.textContent).toBe("60%");
    expect(value.getAttribute("aria-hidden")).toBe("true");

    const track = part(".storage-track").getBoundingClientRect();
    const indicator = part(".storage-indicator").getBoundingClientRect();
    expect(Math.round(indicator.width)).toBe(Math.round(track.width * 0.6));
  });

  test("a new value updates the meter", async () => {
    render(StorageMeter, { props: { value: 60, showControls: true } });
    const el = meter("Storage");
    expect(el.getAttribute("aria-valuenow")).toBe("60");
    expect(part(".storage-value").textContent).toBe("60%");

    await userEvent.click(screen.getByRole("button", { name: "Fill" }));
    await waitFor(() => expect(el.getAttribute("aria-valuenow")).toBe("80"));
    expect(el.getAttribute("aria-valuetext")).toBe("80%");
    expect(part(".storage-value").textContent).toBe("80%");
    expect(part(".storage-indicator").style.width).toBe("80%");
    expect(el.style.getPropertyValue("--joki-meter-percent")).toBe("80%");

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(el.getAttribute("aria-valuenow")).toBe("60"));
    expect(part(".storage-value").textContent).toBe("60%");
  });

  test("min and max set where the value sits", () => {
    render(StorageMeter, { props: { label: "Score", value: 3, min: 1, max: 5 } });
    const score = meter("Score");
    expect(score.getAttribute("aria-valuemin")).toBe("1");
    expect(score.getAttribute("aria-valuemax")).toBe("5");
    expect(score.getAttribute("aria-valuenow")).toBe("3");
    expect(score.getAttribute("aria-valuetext")).toBe("50%");
    expect(part(".storage-value").textContent).toBe("50%");

    const track = part(".storage-track").getBoundingClientRect();
    const indicator = part(".storage-indicator").getBoundingClientRect();
    expect(Math.round(indicator.width)).toBe(Math.round(track.width * 0.5));
  });

  test("a unit format reads the value itself", () => {
    render(StorageMeter, {
      props: {
        label: "Disk",
        value: 128,
        min: 0,
        max: 256,
        locale: "en-US",
        format: { style: "unit", unit: "gigabyte" },
      },
    });
    const disk = meter("Disk");
    expect(disk.getAttribute("aria-valuenow")).toBe("128");
    expect(disk.getAttribute("aria-valuetext")).toBe("128 GB");
    expect(part(".storage-value").textContent).toBe("128 GB");
    expect(part(".storage-indicator").style.width).toBe("50%");
  });

  test("a value label replaces the formatted value for screen readers", () => {
    render(StorageMeter, {
      props: {
        label: "Requests",
        value: 750,
        min: 0,
        max: 1000,
        getValueLabel: (value: number, details: MeterLabelDetails) => `${value} of ${details.max} requests`,
      },
    });
    const requests = meter("Requests");
    expect(requests.getAttribute("aria-valuemin")).toBe("0");
    expect(requests.getAttribute("aria-valuemax")).toBe("1000");
    expect(requests.getAttribute("aria-valuenow")).toBe("750");
    expect(requests.getAttribute("aria-valuetext")).toBe("750 of 1000 requests");
    expect(part(".storage-value").textContent).toBe("75%");
    expect(part(".storage-indicator").style.width).toBe("75%");
  });

  test.each([
    ["above the maximum", 140, 0, 100, "100", "100%", 1],
    ["below the minimum", -20, 10, 60, "10", "0%", 0],
    ["non-finite", Number.NaN, 10, 60, "10", "0%", 0],
  ] as const)("clamps a value %s into bounds", (_case, value, min, max, now, percent, ratio) => {
    render(StorageMeter, { props: { value, min, max } });
    const el = meter("Storage");
    expect(el.getAttribute("aria-valuemin")).toBe(String(min));
    expect(el.getAttribute("aria-valuemax")).toBe(String(max));
    expect(el.getAttribute("aria-valuenow")).toBe(now);
    expect(el.getAttribute("aria-valuetext")).toBe(percent);
    expect(el.style.getPropertyValue("--joki-meter-percent")).toBe(percent);
    const track = part(".storage-track").getBoundingClientRect();
    const indicator = part(".storage-indicator").getBoundingClientRect();
    expect(Math.round(indicator.width)).toBe(Math.round(track.width * ratio));
  });

  test("custom value slot replaces the default formatted text and keeps the unclamped value alongside clamped percent", () => {
    render(StorageMeter, { props: { value: 120, min: 0, max: 100, customValueSlot: true } });
    expect(part(".storage-value").textContent?.trim()).toBe("Used: 100% (120 / 100%)");
  });

  test("supports custom element via `as` and explicit `aria-label` without a label part", () => {
    render(StorageMeter, { props: { value: 60, as: "section", showLabel: false, ariaLabel: "Quota" } });
    const el = meter("Quota");
    expect(el.tagName).toBe("SECTION");
    expect(el.hasAttribute("aria-labelledby")).toBe(false);
    expect(el.getAttribute("aria-label")).toBe("Quota");
  });

  test("dynamically removing JokiMeterLabel clears aria-labelledby", async () => {
    render(StorageMeter, { props: { value: 60, showControls: true } });
    const el = meter("Storage");
    expect(el.getAttribute("aria-labelledby")).toBe(part(".storage-label").id);

    await userEvent.click(screen.getByRole("button", { name: "Toggle label" }));
    await waitFor(() => expect(el.hasAttribute("aria-labelledby")).toBe(false));

    await userEvent.click(screen.getByRole("button", { name: "Toggle label" }));
    await waitFor(() => expect(el.getAttribute("aria-labelledby")).toBe(part(".storage-label").id));
  });

  test.each([
    ["JokiMeterTrack", JokiMeterTrack],
    ["JokiMeterIndicator", JokiMeterIndicator],
    ["JokiMeterLabel", JokiMeterLabel],
    ["JokiMeterValue", JokiMeterValue],
  ] as const)("%s throws when used outside JokiMeter", (name, Component) => {
    expect(() => render(Component)).toThrow(`<${name}> must be used inside <JokiMeter>`);
  });

  describe("server rendering", () => {
    test("meters hydrate without mismatches, stay named, and react to updates", async () => {
      const html = await renderToHtml("./fixtures/StorageMeter.vue", { value: 60, showControls: true });
      const parsed = new DOMParser().parseFromString(html, "text/html").querySelector('[role="meter"]')!;
      const labelId = parsed.getAttribute("aria-labelledby") ?? "";
      expect(parsed.ownerDocument.getElementById(labelId)?.textContent).toBe("Storage");
      expect(parsed.getAttribute("aria-valuenow")).toBe("60");
      expect(parsed.getAttribute("aria-valuetext")).toBe("60%");

      await hydrate(StorageMeter, { html, props: { value: 60, showControls: true } });
      const el = meter("Storage");
      expect(el.getAttribute("aria-labelledby")).toBe(labelId);
      expect(el.getAttribute("aria-valuenow")).toBe("60");
      expect(part(".storage-value").textContent).toBe("60%");

      await userEvent.click(screen.getByRole("button", { name: "Fill" }));
      await waitFor(() => expect(el.getAttribute("aria-valuenow")).toBe("80"));
      expect(part(".storage-value").textContent).toBe("80%");
    });

    test("meters render en-US on the server and adopt page lang after mount", async () => {
      const html = await renderToHtml("./fixtures/StorageMeter.vue", {
        value: 60,
        lang: "fr-FR",
        format: { style: "decimal", minimumFractionDigits: 1 },
      });
      expect(html).toContain("60.0");

      await hydrate(StorageMeter, {
        html,
        props: { value: 60, lang: "fr-FR", format: { style: "decimal", minimumFractionDigits: 1 } },
      });
      await waitFor(() => expect(part(".storage-value").textContent).toBe("60,0"));
    });
  });

  test("passes the meter pattern check left to right and right to left", async () => {
    await checkPatternInBothDirections("meter", async (container) => {
      render(StorageMeter, { container, props: { value: 60 } });
    });
  });
});

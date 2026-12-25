import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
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
  test("a meter is named by its label and reads its value", () => {
    render(StorageMeter, { props: { value: 60 } });
    const el = meter("Storage");
    expect(el.getAttribute("aria-valuemin")).toBe("0");
    expect(el.getAttribute("aria-valuemax")).toBe("100");
    expect(el.getAttribute("aria-valuenow")).toBe("60");
    expect(el.getAttribute("aria-valuetext")).toBe("60%");
    expect(el.style.getPropertyValue("--joki-meter-percent")).toBe("60%");

    const label = part(".storage-label");
    expect(el.getAttribute("aria-labelledby")).toBe(label.id);
  });

  test("the value part shows the formatted value and is hidden from assistive technology", () => {
    render(StorageMeter, { props: { value: 60 } });
    const value = part(".storage-value");
    expect(value.textContent).toBe("60%");
    expect(value.getAttribute("aria-hidden")).toBe("true");
  });

  test("the indicator is as wide as the value", () => {
    render(StorageMeter, { props: { value: 60 } });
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

  test("a value above the maximum reads as the maximum, below the minimum reads as the minimum, and non-finite reads as the minimum", () => {
    const over = render(StorageMeter, { props: { value: 140, min: 0, max: 100 } });
    const overEl = within(over.container).getByRole("meter", { name: "Storage" });
    expect(overEl.getAttribute("aria-valuenow")).toBe("100");
    expect(overEl.getAttribute("aria-valuetext")).toBe("100%");
    expect(overEl.style.getPropertyValue("--joki-meter-percent")).toBe("100%");
    const overTrack = over.container.querySelector<HTMLElement>(".storage-track")!.getBoundingClientRect();
    const overIndicator = over.container.querySelector<HTMLElement>(".storage-indicator")!.getBoundingClientRect();
    expect(Math.round(overIndicator.width)).toBe(Math.round(overTrack.width));
    over.unmount();

    const under = render(StorageMeter, { props: { value: -20, min: 10, max: 60 } });
    const underEl = within(under.container).getByRole("meter", { name: "Storage" });
    expect(underEl.getAttribute("aria-valuemin")).toBe("10");
    expect(underEl.getAttribute("aria-valuemax")).toBe("60");
    expect(underEl.getAttribute("aria-valuenow")).toBe("10");
    expect(underEl.getAttribute("aria-valuetext")).toBe("0%");
    expect(underEl.style.getPropertyValue("--joki-meter-percent")).toBe("0%");
    expect(under.container.querySelector<HTMLElement>(".storage-indicator")!.style.width).toBe("0%");
    under.unmount();

    const nan = render(StorageMeter, { props: { value: Number.NaN, min: 10, max: 60 } });
    const nanEl = within(nan.container).getByRole("meter", { name: "Storage" });
    expect(nanEl.getAttribute("aria-valuenow")).toBe("10");
    expect(nanEl.getAttribute("aria-valuetext")).toBe("0%");
    expect(nanEl.style.getPropertyValue("--joki-meter-percent")).toBe("0%");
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

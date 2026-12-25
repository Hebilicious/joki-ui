import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import JokiProgressIndicator from "../../src/progress/JokiProgressIndicator.vue";
import JokiProgressLabel from "../../src/progress/JokiProgressLabel.vue";
import JokiProgressTrack from "../../src/progress/JokiProgressTrack.vue";
import JokiProgressValue from "../../src/progress/JokiProgressValue.vue";
import type { GaugeLabelDetails } from "../../src/shared/gauge.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import UploadProgress from "./fixtures/UploadProgress.vue";

const progressbar = (name = "Uploading") => screen.getByRole("progressbar", { name });
const part = (selector: string) => document.querySelector<HTMLElement>(selector)!;

describe("JokiProgress", () => {
  test("a progress bar is named by its label and reads its value", () => {
    render(UploadProgress, { props: { value: 40 } });
    const bar = progressbar("Uploading");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("100");
    expect(bar.getAttribute("aria-valuenow")).toBe("40");
    expect(bar.getAttribute("aria-valuetext")).toBe("40%");
    expect(bar.style.getPropertyValue("--joki-progress-percent")).toBe("40%");

    const label = part(".upload-label");
    expect(bar.getAttribute("aria-labelledby")).toBe(label.id);
  });

  test("the value part shows the formatted value and is hidden from assistive technology", () => {
    render(UploadProgress, { props: { value: 40 } });
    const value = part(".upload-value");
    expect(value.textContent).toBe("40%");
    expect(value.getAttribute("aria-hidden")).toBe("true");
  });

  test("the indicator is as wide as the value", () => {
    render(UploadProgress, { props: { value: 40 } });
    const track = part(".upload-track");
    const indicator = part(".upload-indicator");
    expect(indicator.style.width).toBe("40%");
    expect(indicator.style.insetInlineStart).toBe("0px");
    expect(indicator.getBoundingClientRect().width).toBeCloseTo(track.getBoundingClientRect().width * 0.4, 1);
  });

  test("a new value updates the bar", async () => {
    render(UploadProgress, { props: { value: 25, showControls: true } });
    const bar = progressbar("Uploading");
    expect(bar.getAttribute("aria-valuenow")).toBe("25");
    expect(part(".upload-value").textContent).toBe("25%");
    expect(bar.dataset.state).toBe("progressing");

    await userEvent.click(screen.getByRole("button", { name: "Set 75" }));
    await waitFor(() => expect(bar.getAttribute("aria-valuenow")).toBe("75"));
    expect(bar.getAttribute("aria-valuetext")).toBe("75%");
    expect(part(".upload-value").textContent).toBe("75%");
    expect(part(".upload-indicator").style.width).toBe("75%");
    expect(bar.style.getPropertyValue("--joki-progress-percent")).toBe("75%");
    expect(bar.dataset.state).toBe("progressing");

    await userEvent.click(screen.getByRole("button", { name: "Set 100" }));
    await waitFor(() => expect(bar.dataset.state).toBe("complete"));
    expect(bar.getAttribute("aria-valuenow")).toBe("100");
    expect(part(".upload-value").textContent).toBe("100%");
    expect(part(".upload-indicator").style.width).toBe("100%");
  });

  test("every part says whether the task is under way, done, or unknown", async () => {
    render(UploadProgress, { props: { value: 40, showControls: true } });
    const parts = () => [
      progressbar("Uploading"),
      part(".upload-label"),
      part(".upload-value"),
      part(".upload-track"),
      part(".upload-indicator"),
    ];

    for (const el of parts()) expect(el.dataset.state).toBe("progressing");

    await userEvent.click(screen.getByRole("button", { name: "Set 100" }));
    await waitFor(() => expect(progressbar("Uploading").dataset.state).toBe("complete"));
    for (const el of parts()) expect(el.dataset.state).toBe("complete");

    await userEvent.click(screen.getByRole("button", { name: "Set indeterminate" }));
    await waitFor(() => expect(progressbar("Uploading").dataset.state).toBe("indeterminate"));
    for (const el of parts()) expect(el.dataset.state).toBe("indeterminate");
  });

  test("an indeterminate bar has no value", () => {
    render(UploadProgress, { props: { value: null } });
    const bar = progressbar("Uploading");
    expect(bar.dataset.state).toBe("indeterminate");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("100");
    expect(bar.hasAttribute("aria-valuenow")).toBe(false);
    expect(bar.hasAttribute("aria-valuetext")).toBe(false);
    expect(bar.style.getPropertyValue("--joki-progress-percent")).toBe("");
    expect(part(".upload-value").textContent).toBe("");
    expect(part(".upload-indicator").style.width).toBe("");
  });

  test("a unit format reads the value itself", () => {
    render(UploadProgress, {
      props: {
        value: 24,
        min: 0,
        max: 100,
        locale: "en-US",
        format: { style: "unit", unit: "gigabyte" },
      },
    });
    const bar = progressbar("Uploading");
    expect(bar.getAttribute("aria-valuenow")).toBe("24");
    expect(bar.getAttribute("aria-valuetext")).toBe("24 GB");
    expect(part(".upload-value").textContent).toBe("24 GB");
    expect(part(".upload-indicator").style.width).toBe("24%");
  });

  test("a value label replaces the formatted value for screen readers", () => {
    render(UploadProgress, {
      props: {
        value: 3,
        min: 0,
        max: 12,
        getValueLabel: (value: number | null, details: GaugeLabelDetails<number | null>) =>
          `${value} of ${details.max} files (${details.formatted})`,
      },
    });
    const bar = progressbar("Uploading");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("12");
    expect(bar.getAttribute("aria-valuenow")).toBe("3");
    expect(bar.getAttribute("aria-valuetext")).toBe("3 of 12 files (25%)");
    expect(part(".upload-value").textContent).toBe("25%");
    expect(part(".upload-indicator").style.width).toBe("25%");
  });

  test("a value above the maximum reads as the maximum, and below the minimum reads as the minimum", () => {
    const over = render(UploadProgress, { props: { value: 150, min: 0, max: 100 } });
    const overBar = within(over.container).getByRole("progressbar", { name: "Uploading" });
    expect(overBar.getAttribute("aria-valuenow")).toBe("100");
    expect(overBar.getAttribute("aria-valuetext")).toBe("100%");
    expect(overBar.dataset.state).toBe("complete");
    expect(overBar.style.getPropertyValue("--joki-progress-percent")).toBe("100%");
    expect(over.container.querySelector<HTMLElement>(".upload-indicator")!.style.width).toBe("100%");
    over.unmount();

    const under = render(UploadProgress, { props: { value: -20, min: 10, max: 60 } });
    const underBar = within(under.container).getByRole("progressbar", { name: "Uploading" });
    expect(underBar.getAttribute("aria-valuemin")).toBe("10");
    expect(underBar.getAttribute("aria-valuemax")).toBe("60");
    expect(underBar.getAttribute("aria-valuenow")).toBe("10");
    expect(underBar.getAttribute("aria-valuetext")).toBe("0%");
    expect(underBar.dataset.state).toBe("progressing");
    expect(underBar.style.getPropertyValue("--joki-progress-percent")).toBe("0%");
    expect(under.container.querySelector<HTMLElement>(".upload-indicator")!.style.width).toBe("0%");
  });

  test("custom value slot replaces the default formatted text and exposes state", () => {
    render(UploadProgress, { props: { value: 50, customValueSlot: true } });
    expect(part(".upload-value").textContent?.trim()).toBe("Done: 50% (progressing)");
  });

  test("supports custom element via `as`, explicit `aria-label`, and dynamically toggling the label", async () => {
    render(UploadProgress, { props: { value: 40, as: "section", showLabel: false, ariaLabel: "Syncing" } });
    const bar = progressbar("Syncing");
    expect(bar.tagName).toBe("SECTION");
    expect(bar.hasAttribute("aria-labelledby")).toBe(false);
    expect(bar.getAttribute("aria-label")).toBe("Syncing");
  });

  test("dynamically removing JokiProgressLabel clears aria-labelledby", async () => {
    render(UploadProgress, { props: { value: 40, showControls: true } });
    const bar = progressbar("Uploading");
    expect(bar.getAttribute("aria-labelledby")).toBe(part(".upload-label").id);

    await userEvent.click(screen.getByRole("button", { name: "Toggle label" }));
    await waitFor(() => expect(bar.hasAttribute("aria-labelledby")).toBe(false));

    await userEvent.click(screen.getByRole("button", { name: "Toggle label" }));
    await waitFor(() => expect(bar.getAttribute("aria-labelledby")).toBe(part(".upload-label").id));
  });

  test.each([
    ["JokiProgressTrack", JokiProgressTrack],
    ["JokiProgressIndicator", JokiProgressIndicator],
    ["JokiProgressLabel", JokiProgressLabel],
    ["JokiProgressValue", JokiProgressValue],
  ] as const)("%s throws when used outside JokiProgress", (name, Component) => {
    expect(() => render(Component)).toThrow(`<${name}> must be used inside <JokiProgress>`);
  });

  describe("server rendering", () => {
    test("progress bars hydrate without mismatches, and stay named", async () => {
      const html = await renderToHtml("./fixtures/UploadProgress.vue", { value: 40 });
      const parsed = new DOMParser().parseFromString(html, "text/html").querySelector('[role="progressbar"]')!;
      const labelId = parsed.getAttribute("aria-labelledby") ?? "";
      expect(parsed.ownerDocument.getElementById(labelId)?.textContent).toBe("Uploading");
      expect(parsed.getAttribute("aria-valuenow")).toBe("40");
      expect(parsed.getAttribute("aria-valuetext")).toBe("40%");
      expect(parsed.getAttribute("data-state")).toBe("progressing");

      await hydrate(UploadProgress, { html, props: { value: 40 } });
      const bar = progressbar("Uploading");
      expect(bar.getAttribute("aria-labelledby")).toBe(labelId);
      expect(bar.getAttribute("aria-valuenow")).toBe("40");
      expect(part(".upload-value").textContent).toBe("40%");
    });

    test("indeterminate progress bars hydrate without mismatches and adopt page lang after mount", async () => {
      const indeterminateHtml = await renderToHtml("./fixtures/UploadProgress.vue", { value: null });
      const parsed = new DOMParser()
        .parseFromString(indeterminateHtml, "text/html")
        .querySelector('[role="progressbar"]')!;
      expect(parsed.hasAttribute("aria-valuenow")).toBe(false);
      expect(parsed.getAttribute("data-state")).toBe("indeterminate");

      const view = await hydrate(UploadProgress, { html: indeterminateHtml, props: { value: null } });
      expect(within(view.container).getByRole("progressbar", { name: "Uploading" }).dataset.state).toBe("indeterminate");
      view.unmount();

      const localizedHtml = await renderToHtml("./fixtures/UploadProgress.vue", {
        value: 40,
        lang: "fr-FR",
        format: { style: "decimal", minimumFractionDigits: 1 },
      });
      // Server uses en-US until mount so markup never disagrees during hydration, then adopts [lang].
      expect(localizedHtml).toContain("40.0");
      await hydrate(UploadProgress, {
        html: localizedHtml,
        props: { value: 40, lang: "fr-FR", format: { style: "decimal", minimumFractionDigits: 1 } },
      });
      await waitFor(() => expect(part(".upload-value").textContent).toBe("40,0"));
    });
  });

  test("passes the progressbar pattern check in determinate and indeterminate states, left to right and right to left", async () => {
    await checkPatternInBothDirections("progressbar", async (container) => {
      render(UploadProgress, { container, props: { value: 40 } });
    });
    await checkPatternInBothDirections("progressbar", async (container) => {
      render(UploadProgress, { container, props: { value: null } });
    });
  });
});

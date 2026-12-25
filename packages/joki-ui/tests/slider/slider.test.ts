import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";

import JokiSliderControl from "../../src/slider/JokiSliderControl.vue";
import JokiSliderRange from "../../src/slider/JokiSliderRange.vue";
import JokiSliderThumb from "../../src/slider/JokiSliderThumb.vue";
import JokiSliderTrack from "../../src/slider/JokiSliderTrack.vue";
import JokiSliderValue from "../../src/slider/JokiSliderValue.vue";
import type { SliderValueLabelDetails } from "../../src/slider/slider-context.js";
import { checkPattern, checkPatternInBothDirections } from "../shared/check-pattern.ts";
import SliderInField from "./fixtures/SliderInField.vue";
import SliderShowcase from "./fixtures/SliderShowcase.vue";

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

const sliderNamed = (name: string) => screen.getByRole("slider", { name }) as HTMLInputElement;
const trackEl = () => document.querySelector<HTMLElement>(".slider-track")!;
const rangeEl = () => document.querySelector<HTMLElement>(".slider-range")!;
const rootEl = () => document.querySelector<HTMLElement>(".slider-root")!;
const thumbEl = (selector = ".slider-thumb") => document.querySelector<HTMLElement>(selector)!;
const valueEl = () => document.querySelector<HTMLElement>(".slider-value")!;

let nextPointerId = 100;

function pointerDown(target: Element, clientX: number, clientY: number, pointerId = ++nextPointerId): number {
  target.dispatchEvent(
    new PointerEvent("pointerdown", {
      pointerId,
      pointerType: "mouse",
      button: 0,
      buttons: 1,
      isPrimary: true,
      clientX,
      clientY,
      bubbles: true,
      cancelable: true,
    }),
  );
  return pointerId;
}

async function pointerMove(clientX: number, clientY: number, pointerId: number): Promise<void> {
  document.dispatchEvent(
    new PointerEvent("pointermove", {
      pointerId,
      pointerType: "mouse",
      buttons: 1,
      isPrimary: true,
      clientX,
      clientY,
      bubbles: true,
    }),
  );
  await frame();
  await nextTick();
}

async function pointerUp(clientX: number, clientY: number, pointerId: number): Promise<void> {
  document.dispatchEvent(
    new PointerEvent("pointerup", {
      pointerId,
      pointerType: "mouse",
      button: 0,
      buttons: 0,
      isPrimary: true,
      clientX,
      clientY,
      bubbles: true,
    }),
  );
  await nextTick();
}

function trackPoint(fraction: number, options: { vertical?: boolean; rtl?: boolean } = {}) {
  const rect = trackEl().getBoundingClientRect();
  if (options.vertical) {
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height * (1 - fraction),
    };
  }
  return {
    x: options.rtl ? rect.left + rect.width * (1 - fraction) : rect.left + rect.width * fraction,
    y: rect.top + rect.height / 2,
  };
}

function thumbCenter(selector = ".slider-thumb") {
  const rect = thumbEl(selector).getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

describe("JokiSlider", () => {
  test("starts at its default value with ARIA attributes and CSS custom properties", () => {
    render(SliderShowcase);
    const volume = sliderNamed("Volume");
    expect(volume.value).toBe("50");
    expect(volume.getAttribute("aria-valuenow")).toBe("50");
    expect(volume.getAttribute("aria-valuemin")).toBe("0");
    expect(volume.getAttribute("aria-valuemax")).toBe("100");
    expect(volume.getAttribute("aria-valuetext")).toBe("50");
    expect(volume.getAttribute("aria-orientation")).toBe("horizontal");

    expect(thumbEl().style.getPropertyValue("--joki-slider-thumb-position")).toBe("50%");
    expect(rangeEl().style.getPropertyValue("--joki-slider-range-start")).toBe("0%");
    expect(rangeEl().style.getPropertyValue("--joki-slider-range-size")).toBe("50%");
    expect(valueEl().textContent?.trim()).toBe("50");
  });

  test("keyboard steps: arrows, Shift+arrows, PageUp/PageDown, Home/End, bounds, and batched valueCommit", async () => {
    render(SliderShowcase, { props: { defaultValue: 50, step: 2, largeStep: 12 } });
    const volume = sliderNamed("Volume");
    volume.focus();

    await userEvent.keyboard("{ArrowRight}");
    expect(volume.getAttribute("aria-valuenow")).toBe("52");
    await userEvent.keyboard("{ArrowUp}");
    expect(volume.getAttribute("aria-valuenow")).toBe("54");
    await userEvent.keyboard("{ArrowLeft}");
    expect(volume.getAttribute("aria-valuenow")).toBe("52");
    await userEvent.keyboard("{ArrowDown}");
    expect(volume.getAttribute("aria-valuenow")).toBe("50");

    await userEvent.keyboard("{PageUp}");
    expect(volume.getAttribute("aria-valuenow")).toBe("62");
    await userEvent.keyboard("{PageDown}");
    expect(volume.getAttribute("aria-valuenow")).toBe("50");

    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(volume.getAttribute("aria-valuenow")).toBe("62");
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(volume.getAttribute("aria-valuenow")).toBe("50");

    await userEvent.keyboard("{End}");
    expect(volume.getAttribute("aria-valuenow")).toBe("100");
    await userEvent.keyboard("{ArrowRight}");
    expect(volume.getAttribute("aria-valuenow")).toBe("100");

    await userEvent.keyboard("{Home}");
    expect(volume.getAttribute("aria-valuenow")).toBe("0");
    await userEvent.keyboard("{ArrowLeft}");
    expect(volume.getAttribute("aria-valuenow")).toBe("0");

    expect(screen.getByTestId("commits").textContent).toContain("0:step-key:0");
  });

  test("holding a key commits once on keyup", async () => {
    render(SliderShowcase, { props: { defaultValue: 50 } });
    const volume = sliderNamed("Volume");
    volume.focus();

    volume.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    volume.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    volume.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    await nextTick();
    expect(volume.getAttribute("aria-valuenow")).toBe("53");
    expect(screen.getByTestId("commits").textContent).toBe("");

    volume.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
    await nextTick();
    expect(screen.getByTestId("commits").textContent).toBe("53:step-key:0");
  });

  test("fractional step snaps without floating-point drift and preserves step decimals", async () => {
    render(SliderShowcase, { props: { defaultValue: 0.1, min: 0, max: 1, step: 0.1 } });
    const volume = sliderNamed("Volume");
    volume.focus();

    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowRight}");
    expect(volume.getAttribute("aria-valuenow")).toBe("0.3");
    expect(volume.getAttribute("aria-valuetext")).toBe("0.3");
  });

  test("multi-thumb range: Tab order, neighbour bounds, minStepsBetweenThumbs, and range CSS variables", async () => {
    render(SliderShowcase, {
      props: { mode: "range", defaultValue: [20, 80], step: 5, minStepsBetweenThumbs: 2 },
    });
    const minThumb = sliderNamed("Minimum");
    const maxThumb = sliderNamed("Maximum");

    expect(minThumb.getAttribute("aria-valuemin")).toBe("0");
    expect(minThumb.getAttribute("aria-valuemax")).toBe("70");
    expect(maxThumb.getAttribute("aria-valuemin")).toBe("30");
    expect(maxThumb.getAttribute("aria-valuemax")).toBe("100");
    expect(rangeEl().style.getPropertyValue("--joki-slider-range-start")).toBe("20%");
    expect(rangeEl().style.getPropertyValue("--joki-slider-range-size")).toBe("60%");
    expect(valueEl().textContent?.trim()).toBe("20 – 80");

    minThumb.focus();
    await userEvent.keyboard("{End}");
    expect(minThumb.getAttribute("aria-valuenow")).toBe("70");
    await userEvent.keyboard("{ArrowRight}");
    expect(minThumb.getAttribute("aria-valuenow")).toBe("70");

    await userEvent.tab();
    expect(document.activeElement).toBe(maxThumb);
    await userEvent.keyboard("{Home}");
    expect(maxThumb.getAttribute("aria-valuenow")).toBe("80");
  });

  test("a canceled valueChange keeps the value and controlled v-model stays in sync", async () => {
    const canceled = render(SliderShowcase, { props: { cancelChanges: true, defaultValue: 50 } });
    const vol = sliderNamed("Volume");
    vol.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(vol.getAttribute("aria-valuenow")).toBe("50");
    expect(screen.getByTestId("commits").textContent).toBe("");
    canceled.unmount();

    render(SliderShowcase, { props: { controlled: true, defaultValue: 40 } });
    const controlledVol = sliderNamed("Volume");
    controlledVol.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(controlledVol.getAttribute("aria-valuenow")).toBe("41");
    expect(screen.getByTestId("model").textContent).toBe("41");

    await userEvent.click(screen.getByRole("button", { name: "Set external" }));
    await waitFor(() => expect(controlledVol.getAttribute("aria-valuenow")).toBe("75"));
    expect(thumbEl().style.getPropertyValue("--joki-slider-thumb-position")).toBe("75%");
  });

  test("pointer track press focuses and moves thumb (or nearest thumb in range) and commits once", async () => {
    const single = render(SliderShowcase, { props: { defaultValue: 50, useControl: true } });
    const p25 = trackPoint(0.25);
    const id1 = pointerDown(trackEl(), p25.x, p25.y);
    await nextTick();
    expect(sliderNamed("Volume").getAttribute("aria-valuenow")).toBe("25");
    expect(document.activeElement).toBe(sliderNamed("Volume"));
    expect(rootEl().hasAttribute("data-dragging")).toBe(true);
    expect(thumbEl().hasAttribute("data-dragging")).toBe(true);
    expect(screen.getByTestId("commits").textContent).toBe("");

    await pointerUp(p25.x, p25.y, id1);
    expect(rootEl().hasAttribute("data-dragging")).toBe(false);
    expect(thumbEl().hasAttribute("data-dragging")).toBe(false);
    expect(screen.getByTestId("commits").textContent).toBe("25:track-press:0");
    single.unmount();

    render(SliderShowcase, { props: { mode: "range", defaultValue: [20, 80] } });
    const p30 = trackPoint(0.3);
    const id2 = pointerDown(trackEl(), p30.x, p30.y);
    await pointerUp(p30.x, p30.y, id2);
    expect(sliderNamed("Minimum").getAttribute("aria-valuenow")).toBe("30");
    expect(sliderNamed("Maximum").getAttribute("aria-valuenow")).toBe("80");

    const p70 = trackPoint(0.7);
    const id3 = pointerDown(trackEl(), p70.x, p70.y);
    await pointerUp(p70.x, p70.y, id3);
    expect(sliderNamed("Maximum").getAttribute("aria-valuenow")).toBe("70");
    expect(document.activeElement).toBe(sliderNamed("Maximum"));
  });

  test("dragging a thumb preserves off-center grab offset, continues outside track, clamps, and emits input/change properly", async () => {
    render(SliderShowcase, { props: { defaultValue: 50 } });
    const center = thumbCenter();

    const clickId = pointerDown(thumbEl(), center.x + 5, center.y);
    await nextTick();
    expect(sliderNamed("Volume").getAttribute("aria-valuenow")).toBe("50");
    await pointerUp(center.x + 5, center.y, clickId);
    expect(screen.getByTestId("commits").textContent).toBe("");

    const dragId = pointerDown(thumbEl(), center.x + 5, center.y);
    await nextTick();
    expect(sliderNamed("Volume").getAttribute("aria-valuenow")).toBe("50");
    await pointerMove(center.x + 25, center.y + 150, dragId);
    expect(sliderNamed("Volume").getAttribute("aria-valuenow")).toBe("60");
    await pointerMove(center.x + 45, center.y + 150, dragId);
    expect(sliderNamed("Volume").getAttribute("aria-valuenow")).toBe("70");
    expect(Number(screen.getByTestId("input-events").textContent)).toBeGreaterThan(0);
    expect(Number(screen.getByTestId("change-events").textContent)).toBe(0);
    expect(screen.getByTestId("commits").textContent).toBe("");

    await pointerMove(center.x + 500, center.y, dragId);
    expect(sliderNamed("Volume").getAttribute("aria-valuenow")).toBe("100");

    await pointerUp(center.x + 500, center.y, dragId);
    expect(screen.getByTestId("commits").textContent).toBe("100:drag:0");
    expect(Number(screen.getByTestId("change-events").textContent)).toBe(1);
  });

  test("dragging right or left from stacked thumbs picks the upper or lower thumb", async () => {
    const rightView = render(SliderShowcase, { props: { mode: "range", defaultValue: [50, 50] } });
    const rightCenter = thumbCenter(".slider-thumb-min");

    const idRight = pointerDown(thumbEl(".slider-thumb-min"), rightCenter.x, rightCenter.y);
    await nextTick();
    await pointerMove(rightCenter.x + 40, rightCenter.y, idRight);
    await pointerUp(rightCenter.x + 40, rightCenter.y, idRight);
    expect(sliderNamed("Minimum").getAttribute("aria-valuenow")).toBe("50");
    expect(sliderNamed("Maximum").getAttribute("aria-valuenow")).toBe("70");
    expect(document.activeElement).toBe(sliderNamed("Maximum"));
    rightView.unmount();

    render(SliderShowcase, { props: { mode: "range", defaultValue: [50, 50] } });
    const leftCenter = thumbCenter(".slider-thumb-max");
    const idLeft = pointerDown(thumbEl(".slider-thumb-max"), leftCenter.x, leftCenter.y);
    await nextTick();
    await pointerMove(leftCenter.x - 40, leftCenter.y, idLeft);
    await pointerUp(leftCenter.x - 40, leftCenter.y, idLeft);
    expect(sliderNamed("Minimum").getAttribute("aria-valuenow")).toBe("30");
    expect(sliderNamed("Maximum").getAttribute("aria-valuenow")).toBe("50");
    expect(document.activeElement).toBe(sliderNamed("Minimum"));
  });

  test("keyboard and native input events are ignored while dragging", async () => {
    render(SliderShowcase, { props: { defaultValue: 50 } });
    const vol = sliderNamed("Volume");
    const center = thumbCenter();

    const dragId = pointerDown(thumbEl(), center.x, center.y);
    await nextTick();
    vol.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    vol.value = "80";
    vol.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    expect(vol.getAttribute("aria-valuenow")).toBe("50");
    expect(vol.value).toBe("50");

    await pointerUp(center.x, center.y, dragId);
    expect(screen.getByTestId("commits").textContent).toBe("");
  });

  test("screen reader adjustment on native range input updates value and reaches form without duplicate events", async () => {
    render(SliderShowcase, { props: { defaultValue: 50 } });
    const volume = sliderNamed("Volume");
    volume.value = "70";
    volume.dispatchEvent(new Event("input", { bubbles: true }));
    volume.dispatchEvent(new Event("change", { bubbles: true }));
    await nextTick();

    expect(volume.getAttribute("aria-valuenow")).toBe("70");
    expect(screen.getByTestId("commits").textContent).toBe("70:accessibility-adjust:0");
    expect(Number(screen.getByTestId("input-events").textContent)).toBe(1);
    expect(Number(screen.getByTestId("change-events").textContent)).toBe(1);
  });

  test("vertical orientation: aria-orientation, ArrowUp/ArrowDown, bottom=min, and dragging up increases", async () => {
    render(SliderShowcase, { props: { orientation: "vertical", defaultValue: 50 } });
    const volume = sliderNamed("Volume");
    expect(volume.getAttribute("aria-orientation")).toBe("vertical");
    expect(rootEl().dataset.orientation).toBe("vertical");

    volume.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(volume.getAttribute("aria-valuenow")).toBe("51");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    expect(volume.getAttribute("aria-valuenow")).toBe("49");

    const p25 = trackPoint(0.25, { vertical: true });
    const id1 = pointerDown(trackEl(), p25.x, p25.y);
    await pointerUp(p25.x, p25.y, id1);
    expect(volume.getAttribute("aria-valuenow")).toBe("25");

    const center = thumbCenter();
    const id2 = pointerDown(thumbEl(), center.x, center.y);
    await pointerMove(center.x, center.y - 40, id2);
    await pointerUp(center.x, center.y - 40, id2);
    expect(volume.getAttribute("aria-valuenow")).toBe("45");
  });

  test("RTL horizontal slider flips ArrowLeft/ArrowRight and pointer axis", async () => {
    render(SliderShowcase, { props: { dir: "rtl", defaultValue: 50 } });
    const volume = sliderNamed("Volume");
    volume.focus();

    await userEvent.keyboard("{ArrowLeft}");
    expect(volume.getAttribute("aria-valuenow")).toBe("51");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowRight}");
    expect(volume.getAttribute("aria-valuenow")).toBe("49");

    const p25Rtl = trackPoint(0.25, { rtl: true });
    const id = pointerDown(trackEl(), p25Rtl.x, p25Rtl.y);
    await pointerUp(p25Rtl.x, p25Rtl.y, id);
    expect(volume.getAttribute("aria-valuenow")).toBe("25");
  });

  test("formatting with Intl options, locale, getValueLabel, and custom value slot", () => {
    const formatted = render(SliderShowcase, {
      props: {
        mode: "range",
        defaultValue: [20, 80],
        format: { style: "currency", currency: "EUR" },
        locale: "de-DE",
      },
    });
    expect(sliderNamed("Minimum").getAttribute("aria-valuetext")).toMatch(/^20,00\s€$/);
    expect(valueEl().textContent?.trim()).toMatch(/^20,00\s€ – 80,00\s€$/);
    formatted.unmount();

    render(SliderShowcase, {
      props: {
        defaultValue: 3,
        min: 0,
        max: 10,
        getValueLabel: (val: number, details: SliderValueLabelDetails) => `${val} of ${details.max}`,
        customValueSlot: true,
      },
    });
    expect(sliderNamed("Volume").getAttribute("aria-valuetext")).toBe("3 of 10");
    expect(valueEl().textContent?.trim()).toBe("Value: 3");
  });

  test("disabled, disabled fieldset, readonly, and mid-drag disable behavior", async () => {
    const disabledView = render(SliderShowcase, { props: { disabled: true, defaultValue: 50 } });
    const vol = sliderNamed("Volume");
    expect(vol.disabled).toBe(true);
    expect(rootEl().hasAttribute("data-disabled")).toBe(true);
    const p80 = trackPoint(0.8);
    const id = pointerDown(trackEl(), p80.x, p80.y);
    await pointerUp(p80.x, p80.y, id);
    expect(vol.getAttribute("aria-valuenow")).toBe("50");
    disabledView.unmount();

    const roView = render(SliderShowcase, { props: { readonly: true, defaultValue: 50, required: true } });
    const roVol = sliderNamed("Volume");
    expect(roVol.getAttribute("aria-readonly")).toBe("true");
    expect(rootEl().hasAttribute("data-readonly")).toBe(true);
    expect(rootEl().hasAttribute("data-required")).toBe(true);
    roVol.focus();
    expect(document.activeElement).toBe(roVol);
    await userEvent.keyboard("{ArrowRight}");
    expect(roVol.getAttribute("aria-valuenow")).toBe("50");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("submitted").textContent).toBe("volume=50"));
    roView.unmount();

    render(SliderShowcase, { props: { defaultValue: 50 } });
    const activeVol = sliderNamed("Volume");
    const center = thumbCenter();
    const dragId = pointerDown(thumbEl(), center.x, center.y);
    await pointerMove(center.x + 20, center.y, dragId);
    expect(activeVol.getAttribute("aria-valuenow")).toBe("60");
    expect(rootEl().hasAttribute("data-dragging")).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Toggle disabled" }));
    await waitFor(() => expect(rootEl().hasAttribute("data-disabled")).toBe(true));
    expect(rootEl().hasAttribute("data-dragging")).toBe(false);
    expect(screen.getByTestId("commits").textContent).toBe("60:drag:0");

    await userEvent.click(screen.getByRole("button", { name: "Toggle disabled" }));
    await waitFor(() => expect(rootEl().hasAttribute("data-disabled")).toBe(false));

    await userEvent.click(screen.getByRole("button", { name: "Toggle fieldset" }));
    await waitFor(() => expect(rootEl().hasAttribute("data-disabled")).toBe(true));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("submitted").textContent).toBe(""));
  });

  test("form submission (single, range, outside form) and form reset", async () => {
    const single = render(SliderShowcase, { props: { defaultValue: 50, name: "volume" } });
    const vol = sliderNamed("Volume");
    vol.focus();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("submitted").textContent).toBe("volume=51"));

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(vol.getAttribute("aria-valuenow")).toBe("50"));
    expect(screen.getByTestId("changes").textContent).toContain("50:reset:null");
    expect(screen.getByTestId("model").textContent).toBe("50");
    single.unmount();

    const rangeView = render(SliderShowcase, { props: { mode: "range", defaultValue: [20, 80], name: "price" } });
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("submitted").textContent).toBe("price=20/80"));
    rangeView.unmount();

    render(SliderShowcase, { props: { outsideForm: true, defaultValue: 35, name: "external" } });
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("submitted").textContent).toBe("external=35"));
  });

  test("JokiField integration wires label, description, name, and disabled for single and range sliders", async () => {
    const single = render(SliderInField);
    const brightness = sliderNamed("Brightness");
    const desc = screen.getByText("Adjust the level.");
    await waitFor(() => expect(brightness.getAttribute("aria-describedby")).toContain(desc.id));
    const form = document.querySelector("form")!;
    expect(new FormData(form).get("brightness")).toBe("40");
    await userEvent.click(screen.getByText("Brightness"));
    expect(document.activeElement).toBe(brightness);
    single.unmount();

    const rangeField = render(SliderInField, { props: { range: true, disabled: true } });
    const group = await screen.findByRole("group", { name: "Price range" });
    expect(group.hasAttribute("data-disabled")).toBe(true);
    expect(sliderNamed("Minimum price").disabled).toBe(true);
    expect(sliderNamed("Maximum price").disabled).toBe(true);
    expect(new FormData(document.querySelector("form")!).get("price")).toBeNull();
    rangeField.unmount();
  });

  test("SSR markup hydrates cleanly and stays interactive", async () => {
    const html = await renderToHtml("./fixtures/SliderShowcase.vue", { mode: "range", defaultValue: [25, 75] });
    expect(html).toContain('aria-valuenow="25"');
    expect(html).toContain('aria-valuenow="75"');
    expect(html).toContain("--joki-slider-thumb-position:25%");
    expect(html).toContain("25 – 75");

    const view = await hydrate(SliderShowcase, { html, props: { mode: "range", defaultValue: [25, 75] } });
    const minThumb = sliderNamed("Minimum");
    minThumb.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(minThumb.getAttribute("aria-valuenow")).toBe("26");
    view.unmount();

    const singleHtml = await renderToHtml("./fixtures/SliderShowcase.vue", { defaultValue: 40 });
    const adoptedView = await hydrate(SliderShowcase, {
      html: singleHtml,
      props: { defaultValue: 40 },
      beforeHydrate: (container) => {
        const rangeInput = container.querySelector<HTMLInputElement>('input[type="range"]')!;
        rangeInput.value = "65";
      },
    });
    await waitFor(() => expect(sliderNamed("Volume").getAttribute("aria-valuenow")).toBe("65"));
    expect(sliderNamed("Volume").value).toBe("65");
    adoptedView.unmount();

    const offGridHtml = await renderToHtml("./fixtures/SliderShowcase.vue", { defaultValue: 45, step: 10 });
    const offGridView = await hydrate(SliderShowcase, {
      html: offGridHtml,
      props: { defaultValue: 45, step: 10 },
    });
    expect(sliderNamed("Volume").getAttribute("aria-valuenow")).toBe("45");
    expect(screen.getByTestId("model").textContent).toBe("45");
    offGridView.unmount();

    const roHtml = await renderToHtml("./fixtures/SliderShowcase.vue", { defaultValue: 40, readonly: true });
    const roHydrated = await hydrate(SliderShowcase, {
      html: roHtml,
      props: { defaultValue: 40, readonly: true },
      beforeHydrate: (container) => {
        const rangeInput = container.querySelector<HTMLInputElement>('input[type="range"]')!;
        rangeInput.value = "70";
      },
    });
    expect(sliderNamed("Volume").getAttribute("aria-valuenow")).toBe("40");
    expect(sliderNamed("Volume").value).toBe("40");
    roHydrated.unmount();
  });

  test("out-of-root usage throws descriptive errors for every part", () => {
    expect(() => render(JokiSliderControl)).toThrow("<JokiSliderControl> must be used inside <JokiSlider>");
    expect(() => render(JokiSliderTrack)).toThrow("<JokiSliderTrack> must be used inside <JokiSlider>");
    expect(() => render(JokiSliderRange)).toThrow("<JokiSliderRange> must be used inside <JokiSlider>");
    expect(() => render(JokiSliderThumb)).toThrow("<JokiSliderThumb> must be used inside <JokiSlider>");
    expect(() => render(JokiSliderValue)).toThrow("<JokiSliderValue> must be used inside <JokiSlider>");
  });

  test("passes WAI-ARIA slider pattern checks in both directions (single, range, vertical, readonly)", async () => {
    await checkPatternInBothDirections("slider", async (container) => {
      render(SliderShowcase, { container, props: { defaultValue: 50 } });
    });

    await checkPatternInBothDirections("slider", async (container) => {
      render(SliderShowcase, { container, props: { mode: "range", defaultValue: [20, 80] } });
    });

    const verticalView = render(SliderShowcase, { props: { orientation: "vertical", defaultValue: 50 } });
    await checkPattern(verticalView.container, "slider");
    verticalView.unmount();

    const roView = render(SliderShowcase, { props: { readonly: true, defaultValue: 50 } });
    await checkPattern(roView.container, "slider");
    roView.unmount();
  });
});

import { hydrate, render, renderToHtml, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import JokiColorPickerArea from "../../src/color-picker/JokiColorPickerArea.vue";
import JokiColorPickerAreaCanvas from "../../src/color-picker/JokiColorPickerAreaCanvas.vue";
import JokiColorPickerAreaThumb from "../../src/color-picker/JokiColorPickerAreaThumb.vue";
import JokiColorPickerChannelInput from "../../src/color-picker/JokiColorPickerChannelInput.vue";
import JokiColorPickerEyeDropper from "../../src/color-picker/JokiColorPickerEyeDropper.vue";
import JokiColorPickerInput from "../../src/color-picker/JokiColorPickerInput.vue";
import JokiColorPickerSlider from "../../src/color-picker/JokiColorPickerSlider.vue";
import JokiColorPickerSliderThumb from "../../src/color-picker/JokiColorPickerSliderThumb.vue";
import JokiColorPickerSwatch from "../../src/color-picker/JokiColorPickerSwatch.vue";
import JokiColorPickerSwatches from "../../src/color-picker/JokiColorPickerSwatches.vue";
import JokiColorPickerSwatchItem from "../../src/color-picker/JokiColorPickerSwatchItem.vue";
import { createColorPickerController } from "../../src/color-picker/color-picker-context.js";
import { isInGamut } from "../../src/color-picker/color-gamut.js";
import { parseColor } from "../../src/color-picker/color-parse.js";
import { checkPattern, checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ColorPickerControlled from "./fixtures/ColorPickerControlled.vue";
import ColorPickerInField from "./fixtures/ColorPickerInField.vue";
import ColorPickerPopover from "./fixtures/ColorPickerPopover.vue";
import ColorPickerShowcase from "./fixtures/ColorPickerShowcase.vue";

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

const rootEl = () => document.querySelector<HTMLElement>(".picker-root")!;
const areaEl = () => document.querySelector<HTMLElement>(".picker-area")!;
const areaThumb = (name = "Saturation and brightness") => screen.getByRole("slider", { name });
const sliderThumb = (name: string) => screen.getByRole("slider", { name });
const sliderTrack = (channel: string) =>
  document.querySelector<HTMLElement>(`[data-channel="${channel}"]:not([role="slider"])`)!;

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

async function pointerMove(clientX: number, clientY: number, pointerId: number, buttons = 1): Promise<void> {
  document.dispatchEvent(
    new PointerEvent("pointermove", {
      pointerId,
      pointerType: "mouse",
      buttons,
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

describe("JokiColorPicker core", () => {
  test("shows default black when omitted and reflects custom defaultValue across parts and CSS variables", () => {
    const empty = render(ColorPickerShowcase, { props: { defaultValue: undefined } });
    expect(screen.getByTestId("value").textContent).toBe("#000000");
    expect(rootEl().getAttribute("role")).toBe("group");
    expect(rootEl().style.getPropertyValue("--joki-color-picker-color")).toBe("hsl(0 0% 0%)");
    empty.unmount();

    render(ColorPickerShowcase, { props: { defaultValue: "#3b82f6" } });
    expect(screen.getByRole("group", { name: "Brand color" })).toBeTruthy();
    expect(screen.getByTestId("value").textContent).toBe("#3b82f6");
    expect(sliderThumb("Hue").getAttribute("aria-valuetext")).toBe("217 degrees");
    expect(areaThumb().getAttribute("aria-roledescription")).toBe("2D slider");
    expect(areaThumb().getAttribute("aria-valuetext")).toBe("Saturation 76%, Brightness 96%");
    expect(areaEl().style.getPropertyValue("--joki-color-picker-area-background")).toContain("linear-gradient");
    expect(areaThumb().style.getPropertyValue("--joki-color-picker-area-x")).toContain("%");
    expect(Number.parseFloat(areaThumb().style.getPropertyValue("--joki-color-picker-area-x"))).toBeCloseTo(76, 0);
    expect(areaThumb().style.getPropertyValue("--joki-color-picker-area-y")).toContain("%");
    expect(Number.parseFloat(areaThumb().style.getPropertyValue("--joki-color-picker-area-y"))).toBeCloseTo(4, 0);
    expect(sliderTrack("hue").style.getPropertyValue("--joki-color-picker-slider-background")).toContain("linear-gradient");
    expect(sliderTrack("alpha").style.getPropertyValue("--joki-color-picker-slider-background")).toContain("/ 0)");
    expect(sliderThumb("Hue").style.getPropertyValue("--joki-color-picker-slider-thumb-position")).toContain("%");
  });

  test("pressing the area moves the color, focuses the thumb, and commits on lift; dragging commits once and swallows click", async () => {
    render(ColorPickerShowcase, { props: { defaultValue: "#3b82f6" } });
    const box = areaEl().getBoundingClientRect();

    const pressId = pointerDown(areaEl(), box.left + 1, box.top + 1);
    await nextTick();
    expect(areaThumb().getAttribute("aria-valuetext")).toMatch(/^Saturation [0-2]%, Brightness (9[89]|100)%$/);
    expect(document.activeElement).toBe(areaThumb());
    expect(rootEl().hasAttribute("data-dragging")).toBe(true);
    expect(screen.getByTestId("changes").textContent).toMatch(/:track-press$/);
    expect(screen.getByTestId("commits").textContent).toBe("");

    await pointerUp(box.left + 1, box.top + 1, pressId);
    expect(rootEl().hasAttribute("data-dragging")).toBe(false);
    expect(screen.getByTestId("commits").textContent).toMatch(/:track-press$/);

    const clicks: number[] = [];
    areaEl().addEventListener("click", () => clicks.push(1));

    const dragId = pointerDown(areaEl(), box.left + 20, box.top + 20);
    await nextTick();
    await nextTick();
    const afterPress = screen.getByTestId("native-events").textContent?.split(",").filter(Boolean) ?? [];
    const afterPressInputs = afterPress.filter((entry) => entry.startsWith("input:")).length;
    const afterPressChanges = afterPress.filter((entry) => entry.startsWith("change:")).length;
    expect(afterPressChanges).toBe(1);

    await pointerMove(box.left + 160, box.top + 160, dragId);
    await nextTick();
    const duringDrag = screen.getByTestId("native-events").textContent?.split(",").filter(Boolean) ?? [];
    expect(duringDrag.filter((entry) => entry.startsWith("input:")).length).toBeGreaterThan(afterPressInputs);
    expect(duringDrag.filter((entry) => entry.startsWith("change:")).length).toBe(afterPressChanges);
    expect(screen.getByTestId("commits").textContent?.split(",")).toHaveLength(1);

    await userEvent.keyboard("{End}");
    expect(screen.getByTestId("commits").textContent?.split(",")).toHaveLength(1);

    await pointerUp(box.left + 160, box.top + 160, dragId);
    await nextTick();

    areaEl().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(clicks).toHaveLength(0);
    expect(screen.getByTestId("commits").textContent?.split(",")).toHaveLength(2);
    expect(screen.getByTestId("commits").textContent).toMatch(/:drag$/);
    const afterDrag = screen.getByTestId("native-events").textContent?.split(",").filter(Boolean) ?? [];
    expect(afterDrag.filter((entry) => entry.startsWith("change:")).length).toBe(afterPressChanges + 1);
  });

  test("dragging along horizontal and vertical sliders follows the pointer and commits once", async () => {
    const horiz = render(ColorPickerShowcase, { props: { defaultValue: "#3b82f6" } });
    const track = sliderTrack("hue");
    const box = track.getBoundingClientRect();
    const midY = box.top + box.height / 2;

    const pid = pointerDown(track, box.left + 2, midY);
    await nextTick();
    await pointerMove(box.left + box.width / 3, midY, pid);
    expect(sliderThumb("Hue").getAttribute("aria-valuenow")).toMatch(/^1[12]\d$/);
    expect(screen.getByTestId("commits").textContent).toBe("");

    await pointerUp(box.left + box.width / 3, midY, pid);
    expect(screen.getByTestId("commits").textContent).toMatch(/:drag$/);
    horiz.unmount();

    const vert = render(ColorPickerShowcase, {
      props: { defaultValue: "#ff0000", orientation: "vertical", sliderChannel: "hue" },
    });
    const vTrack = sliderTrack("hue");
    expect(vTrack.getAttribute("data-orientation")).toBe("vertical");
    expect(vTrack.style.getPropertyValue("--joki-color-picker-slider-background")).toContain("to top");
    const vBox = vTrack.getBoundingClientRect();
    const vPid = pointerDown(vTrack, vBox.left + vBox.width / 2, vBox.bottom - vBox.height * 0.5);
    await nextTick();
    await pointerUp(vBox.left + vBox.width / 2, vBox.bottom - vBox.height * 0.5, vPid);
    expect(Number(sliderThumb("Hue").getAttribute("aria-valuenow"))).toBeGreaterThanOrEqual(175);
    expect(Number(sliderThumb("Hue").getAttribute("aria-valuenow"))).toBeLessThanOrEqual(185);
    vert.unmount();
  });

  test("keyboard steps sliders and 2D area with Shift, PageUp/Down, Home/End, and preserves hue across gray", async () => {
    render(ColorPickerShowcase, { props: { defaultValue: "#3b82f6" } });
    const hue = sliderThumb("Hue");
    hue.focus();

    await userEvent.keyboard("{ArrowRight}");
    expect(hue.getAttribute("aria-valuenow")).toBe("218");
    expect(screen.getByTestId("commits").textContent).toMatch(/:step-key$/);

    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(hue.getAttribute("aria-valuenow")).toBe("208");

    await userEvent.keyboard("{PageUp}");
    expect(hue.getAttribute("aria-valuenow")).toBe("244");
    await userEvent.keyboard("{PageDown}");
    expect(hue.getAttribute("aria-valuenow")).toBe("208");

    await userEvent.keyboard("{End}");
    expect(hue.getAttribute("aria-valuenow")).toBe("360");
    await userEvent.keyboard("{Home}");
    expect(hue.getAttribute("aria-valuenow")).toBe("0");

    const area = areaThumb();
    area.focus();
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{ArrowLeft}");
    expect(area.getAttribute("aria-valuetext")).toBe("Saturation 75%, Brightness 97%");

    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(area.getAttribute("aria-valuetext")).toBe("Saturation 65%, Brightness 97%");

    await userEvent.keyboard("{PageDown}");
    expect(area.getAttribute("aria-valuetext")).toBe("Saturation 65%, Brightness 87%");
    await userEvent.keyboard("{PageUp}");
    expect(area.getAttribute("aria-valuetext")).toBe("Saturation 65%, Brightness 97%");

    await userEvent.keyboard("{Home}");
    expect(area.getAttribute("aria-valuetext")).toBe("Saturation 0%, Brightness 97%");
    await userEvent.keyboard("{End}");
    expect(area.getAttribute("aria-valuetext")).toBe("Saturation 100%, Brightness 97%");
  });

  test("preserves hue across achromatic values in both uncontrolled and controlled v-model modes", async () => {
    const uncontrolled = render(ColorPickerShowcase, { props: { defaultValue: "hsl(200 50% 50%)" } });
    areaThumb().focus();
    await userEvent.keyboard("{Home}");
    expect(areaThumb().getAttribute("aria-valuetext")).toBe("Saturation 0%, Brightness 75%");
    await userEvent.keyboard("{End}");
    expect(sliderThumb("Hue").getAttribute("aria-valuenow")).toBe("200");
    uncontrolled.unmount();

    const controlled = render(ColorPickerControlled, { props: { initialValue: "#bf8040" } });
    areaThumb().focus();
    await userEvent.keyboard("{Home}");
    await nextTick();
    await userEvent.keyboard("{End}");
    await nextTick();
    expect(screen.getByTestId("controlled-value").textContent).toBe("#bf6000");

    await userEvent.click(screen.getByRole("button", { name: "Set green" }));
    await nextTick();
    expect(sliderThumb("Hue").getAttribute("aria-valuenow")).toBe("120");
    controlled.unmount();

    const fixed = render(ColorPickerShowcase, { props: { modelValue: "#3b82f6" } });
    sliderThumb("Hue").focus();
    await userEvent.keyboard("{End}");
    await nextTick();
    expect(screen.getByTestId("value").textContent).toBe("#3b82f6");
    expect(sliderThumb("Hue").getAttribute("aria-valuetext")).toBe("217 degrees");

    const fixedBox = sliderTrack("hue").getBoundingClientRect();
    const fixedY = fixedBox.top + fixedBox.height / 2;
    const fixedPid = pointerDown(sliderTrack("hue"), fixedBox.left + 10, fixedY);
    await nextTick();
    await pointerMove(fixedBox.left + fixedBox.width * 0.8, fixedY, fixedPid);
    await nextTick();
    await pointerUp(fixedBox.left + fixedBox.width * 0.8, fixedY, fixedPid);
    await nextTick();
    expect(screen.getByTestId("value").textContent).toBe("#3b82f6");
    expect(sliderThumb("Hue").getAttribute("aria-valuetext")).toBe("217 degrees");
    expect(screen.getByTestId("commits").textContent).not.toMatch(/:drag$/);
    fixed.unmount();
  });

  test("RTL reverses horizontal slider and area x-axis keyboard and pointer directions", async () => {
    render(ColorPickerShowcase, { props: { defaultValue: "hsl(180 50% 50%)", dir: "rtl" } });
    await nextTick();
    expect(areaEl().style.getPropertyValue("--joki-color-picker-area-background")).toContain("to left");
    expect(sliderTrack("hue").style.getPropertyValue("--joki-color-picker-slider-background")).toContain("to left");

    const hue = sliderThumb("Hue");
    hue.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(hue.getAttribute("aria-valuenow")).toBe("181");
    await userEvent.keyboard("{ArrowRight}");
    expect(hue.getAttribute("aria-valuenow")).toBe("180");

    const area = areaThumb();
    area.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(area.getAttribute("aria-valuetext")).toBe("Saturation 68%, Brightness 75%");

    const box = sliderTrack("hue").getBoundingClientRect();
    const pid = pointerDown(sliderTrack("hue"), box.left + 2, box.top + box.height / 2);
    await nextTick();
    await pointerUp(box.left + 2, box.top + box.height / 2, pid);
    expect(Number(hue.getAttribute("aria-valuenow"))).toBeGreaterThan(350);
  });

  test("controller reads/writes/focuses the picker and a canceled valueChange keeps the value unchanged", async () => {
    const controller = createColorPickerController();
    const first = render(ColorPickerShowcase, { props: { defaultValue: "#3b82f6", controller } });
    expect(controller.getValue()).toBe("#3b82f6");
    expect(controller.setValue("rebeccapurple")).toBe(true);
    await nextTick();
    expect(screen.getByTestId("value").textContent).toBe("#663399");
    expect(controller.setValue("oklch(0.7 0.25 150)")).toBe(true);
    await nextTick();
    expect(controller.getValue()).toBe("#00c248");
    expect(controller.setValue("not a color")).toBe(false);
    expect(controller.getValue()).toBe("#00c248");

    controller.focus();
    expect(document.activeElement).toBe(areaThumb());
    first.unmount();

    const canceled = render(ColorPickerShowcase, {
      props: { defaultValue: "#3b82f6", cancelChanges: true },
    });
    sliderThumb("Hue").focus();
    await userEvent.keyboard("{End}");
    expect(screen.getByTestId("value").textContent).toBe("#3b82f6");
    expect(sliderThumb("Hue").getAttribute("aria-valuetext")).toBe("217 degrees");
    expect(screen.getByTestId("commits").textContent).toBe("");
    canceled.unmount();
  });

  test("OKLCH out-of-gamut drag marks data-out-of-gamut and snaps on lift; gamut=false allows wide colors; canvas paints gamut edge", async () => {
    const oklch = render(ColorPickerShowcase, {
      props: { space: "oklch", defaultValue: "oklch(0.7 0.1 150)", showCanvas: true },
    });
    await frame();

    const canvas = document.querySelector<HTMLCanvasElement>(".picker-canvas")!;
    expect(canvas.getAttribute("aria-hidden")).toBe("true");
    const ctx = canvas.getContext("2d")!;
    const grayAlpha = ctx.getImageData(0, Math.floor(canvas.height / 2), 1, 1).data[3];
    const vividAlpha = ctx.getImageData(canvas.width - 1, Math.floor(canvas.height / 2), 1, 1).data[3];
    expect({ grayAlpha, vividAlpha }).toEqual({ grayAlpha: 255, vividAlpha: 0 });

    await oklch.rerender({
      space: "oklch",
      defaultValue: "oklch(0.7 0.1 150)",
      showCanvas: true,
      areaX: "lightness",
      areaY: "chroma",
    });
    await frame();
    const swappedTopAlpha = ctx.getImageData(Math.floor(canvas.width / 2), 0, 1, 1).data[3];
    const swappedBottomAlpha = ctx.getImageData(Math.floor(canvas.width / 2), canvas.height - 1, 1, 1).data[3];
    expect({ swappedTopAlpha, swappedBottomAlpha }).toEqual({ swappedTopAlpha: 0, swappedBottomAlpha: 255 });

    await oklch.rerender({
      space: "oklch",
      defaultValue: "oklch(0.7 0.1 150)",
      showCanvas: true,
      areaX: undefined,
      areaY: undefined,
    });
    await frame();

    const thumb = areaThumb("Chroma and lightness");
    const box = areaEl().getBoundingClientRect();
    const y = box.top + box.height * 0.3;

    const pid = pointerDown(areaEl(), box.left + box.width / 4, y);
    await nextTick();
    await pointerMove(box.left + box.width - 2, y, pid);
    expect(rootEl().hasAttribute("data-out-of-gamut")).toBe(true);
    expect(screen.getByTestId("oog").textContent).toBe("true");
    const draggedVal = screen.getByTestId("value").textContent!;
    expect(parseColor(draggedVal)?.coords[1] ?? 1).toBeLessThan(0.3);

    await pointerUp(box.left + box.width - 2, y, pid);
    expect(rootEl().hasAttribute("data-out-of-gamut")).toBe(false);
    expect(Number(thumb.getAttribute("aria-valuenow"))).toBeLessThan(0.3);
    oklch.unmount();

    const keyOklch = render(ColorPickerShowcase, {
      props: { space: "oklch", defaultValue: "oklch(0.7 0.1 150)" },
    });
    areaThumb("Chroma and lightness").focus();
    await userEvent.keyboard("{End}");
    expect(isInGamut(parseColor(screen.getByTestId("value").textContent!)!)).toBe(true);
    expect(rootEl().hasAttribute("data-out-of-gamut")).toBe(false);
    expect(areaThumb("Chroma and lightness").getAttribute("aria-valuenow")).not.toBe("0.4");
    keyOklch.unmount();

    const unlimited = render(ColorPickerShowcase, {
      props: { space: "oklch", defaultValue: "oklch(0.7 0.1 150)", gamut: false },
    });
    areaThumb("Chroma and lightness").focus();
    await userEvent.keyboard("{End}");
    expect(screen.getByTestId("value").textContent).toBe("oklch(0.7 0.4 150)");
    unlimited.unmount();
  });

  test("forms submit under name, reset returns to defaultValue, disabled and fieldset-disabled submit nothing", async () => {
    const view = render(ColorPickerShowcase, {
      props: { defaultValue: "#3b82f6", inForm: true, name: "color" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByTestId("submitted").textContent).toBe("color=#3b82f6");

    sliderThumb("Hue").focus();
    await userEvent.keyboard("{End}");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByTestId("submitted").textContent).not.toBe("color=#3b82f6");

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(screen.getByTestId("value").textContent).toBe("#3b82f6"));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByTestId("submitted").textContent).toBe("color=#3b82f6");
    view.unmount();

    const disabledView = render(ColorPickerShowcase, {
      props: { defaultValue: "#3b82f6", inForm: true, name: "color", disabled: true },
    });
    expect(sliderThumb("Hue").getAttribute("tabindex")).toBe("-1");
    expect(areaThumb().getAttribute("aria-disabled")).toBe("true");
    const box = areaEl().getBoundingClientRect();
    const pid = pointerDown(areaEl(), box.left + 1, box.top + 1);
    await pointerUp(box.left + 1, box.top + 1, pid);
    expect(screen.getByTestId("value").textContent).toBe("#3b82f6");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByTestId("submitted").textContent).toBe("");
    disabledView.unmount();

    const fieldsetView = render(ColorPickerShowcase, {
      props: { defaultValue: "#3b82f6", inForm: true, name: "color", fieldsetDisabled: true },
    });
    await waitFor(() => expect(rootEl().hasAttribute("data-disabled")).toBe(true));
    expect(sliderThumb("Hue").getAttribute("tabindex")).toBe("-1");
    expect(new FormData(document.querySelector("form")!).get("color")).toBeNull();
    fieldsetView.unmount();
  });

  test("readonly keeps focus and submission, and turning readonly mid-drag stops the drag and commits once", async () => {
    const ro = render(ColorPickerShowcase, {
      props: { defaultValue: "#3b82f6", readonly: true, inForm: true, name: "color" },
    });
    expect(areaThumb().getAttribute("tabindex")).toBe("0");
    expect(areaThumb().getAttribute("aria-readonly")).toBe("true");
    sliderThumb("Hue").focus();
    await userEvent.keyboard("{End}");
    expect(sliderThumb("Hue").getAttribute("aria-valuetext")).toBe("217 degrees");
    expect(screen.getByTestId("value").textContent).toBe("#3b82f6");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByTestId("submitted").textContent).toBe("color=#3b82f6");
    ro.unmount();

    for (const target of ["area", "slider"] as const) {
      const view = render(ColorPickerShowcase, {
        props: { defaultValue: "hsl(0 100% 50%)", readonly: false },
      });
      const el = target === "area" ? areaEl() : sliderTrack("hue");
      const box = el.getBoundingClientRect();
      const midY = box.top + box.height / 2;

      const pid = pointerDown(el, box.left + box.width * 0.2, midY);
      await nextTick();
      await pointerMove(box.left + box.width * 0.4, midY, pid);
      const held = screen.getByTestId("value").textContent!;

      await view.rerender({ defaultValue: "hsl(0 100% 50%)", readonly: true });
      await pointerMove(box.left + box.width * 0.9, midY, pid);
      await pointerUp(box.left + box.width * 0.9, midY, pid);

      expect(screen.getByTestId("value").textContent).toBe(held);
      expect(screen.getByTestId("commits").textContent?.split(",").filter(Boolean)).toHaveLength(1);
      view.unmount();
    }
  });

  test("integrates with JokiField for label activation, description, name, disabled, and invalid state", async () => {
    const view = render(ColorPickerInField, { props: { invalid: true } });
    const group = await screen.findByRole("group", { name: "Accent color" });
    const desc = screen.getByText("Pick the primary brand color.");
    await waitFor(() => expect(group.getAttribute("aria-describedby")).toContain(desc.id));
    expect(group.getAttribute("aria-invalid")).toBe("true");
    expect(group.hasAttribute("data-invalid")).toBe(true);

    const form = document.querySelector("form")!;
    expect(new FormData(form).get("accent")).toBe("#3b82f6");

    await userEvent.click(screen.getByText("Accent color"));
    expect(document.activeElement).toBe(areaThumb());
    view.unmount();

    const disabledField = render(ColorPickerInField, { props: { disabled: true } });
    const disabledGroup = await screen.findByRole("group", { name: "Accent color" });
    expect(disabledGroup.hasAttribute("data-disabled")).toBe(true);
    expect(new FormData(document.querySelector("form")!).get("accent")).toBeNull();
    disabledField.unmount();
  });

  test("SSR renders parts at default value and hydrates cleanly without mismatches", async () => {
    const html = await renderToHtml("./fixtures/ColorPickerShowcase.vue", { defaultValue: "#3b82f6" });
    const template = document.createElement("template");
    template.innerHTML = html;
    const content = template.content;

    const root = content.querySelector<HTMLElement>(".picker-root")!;
    expect(root.getAttribute("role")).toBe("group");
    expect(root.getAttribute("style")).toContain("--joki-color-picker-color:");
    expect(content.querySelector(".picker-area")?.getAttribute("style")).toContain(
      "--joki-color-picker-area-background:linear-gradient",
    );
    expect(content.querySelector(".picker-slider-primary")?.getAttribute("style")).toContain(
      "--joki-color-picker-slider-background:linear-gradient",
    );
    const hueThumbEl = content.querySelector(".picker-slider-thumb-primary")!;
    expect(hueThumbEl.getAttribute("aria-valuenow")).toMatch(/^217(\.\d+)?$/);
    expect(hueThumbEl.getAttribute("aria-valuetext")).toBe("217 degrees");
    expect(content.querySelector<HTMLInputElement>('input[type="hidden"]')?.getAttribute("value")).toBe("#3b82f6");
    expect(content.querySelector<HTMLInputElement>(".picker-input")?.getAttribute("value")).toBe("#3b82f6");
    const channelEl = content.querySelector<HTMLInputElement>(".picker-channel-input")!;
    expect(channelEl.getAttribute("type")).toBe("number");
    expect(channelEl.getAttribute("value")).toBe("100");
    expect(content.querySelector(".picker-swatch")?.getAttribute("role")).toBe("img");
    expect(content.querySelector(".picker-swatches")?.getAttribute("role")).toBe("listbox");
    const ssrSwatches = [...content.querySelectorAll(".picker-swatch-item")];
    expect(ssrSwatches.filter((el) => el.getAttribute("tabindex") === "0")).toHaveLength(1);
    expect(ssrSwatches.some((el) => el.getAttribute("data-state") === "checked")).toBe(true);
    const eyeDropperEl = content.querySelector(".picker-eyedropper")!;
    expect(eyeDropperEl.hasAttribute("data-unsupported")).toBe(false);
    expect(eyeDropperEl.hasAttribute("disabled")).toBe(false);

    const hydrated = await hydrate(ColorPickerShowcase, {
      html,
      props: { defaultValue: "#3b82f6" },
    });
    const hue = sliderThumb("Hue");
    hue.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(hue.getAttribute("aria-valuenow")).toBe("218");
    hydrated.unmount();

    const adoptedFocused = await hydrate(ColorPickerShowcase, {
      html,
      props: { defaultValue: "#3b82f6" },
      beforeHydrate: (container) => {
        const textInput = container.querySelector<HTMLInputElement>(".picker-input")!;
        textInput.focus();
        textInput.value = "rebeccapurple";
      },
    });
    const focusedInput = screen.getByRole<HTMLInputElement>("textbox", { name: "Color value" });
    expect(focusedInput.value).toBe("rebeccapurple");
    expect(screen.getByTestId("value").textContent).toBe("#3b82f6");
    await userEvent.keyboard("{Enter}");
    expect(focusedInput.value).toBe("#663399");
    expect(screen.getByTestId("value").textContent).toBe("#663399");
    adoptedFocused.unmount();

    const adoptedBlurred = await hydrate(ColorPickerShowcase, {
      html,
      props: { defaultValue: "#3b82f6" },
      beforeHydrate: (container) => {
        const textInput = container.querySelector<HTMLInputElement>(".picker-input")!;
        textInput.value = "rebeccapurple";
      },
    });
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Color value" }).value).toBe("#663399");
    expect(screen.getByTestId("value").textContent).toBe("#663399");
    adoptedBlurred.unmount();
  });

  test("out-of-root usage throws descriptive errors for every child part", () => {
    expect(() => render(JokiColorPickerArea)).toThrow("<JokiColorPickerArea> must be used inside <JokiColorPicker>");
    expect(() => render(JokiColorPickerAreaThumb)).toThrow(
      "<JokiColorPickerAreaThumb> must be used inside <JokiColorPicker>",
    );
    expect(() => render(JokiColorPickerAreaCanvas)).toThrow(
      "<JokiColorPickerAreaCanvas> must be used inside <JokiColorPicker>",
    );
    expect(() => render(JokiColorPickerSlider)).toThrow(
      "<JokiColorPickerSlider> must be used inside <JokiColorPicker>",
    );
    expect(() => render(JokiColorPickerSliderThumb)).toThrow(
      "<JokiColorPickerSliderThumb> must be used inside <JokiColorPicker>",
    );
    expect(() => render(JokiColorPickerInput)).toThrow(
      "<JokiColorPickerInput> must be used inside <JokiColorPicker>",
    );
    expect(() => render(JokiColorPickerChannelInput)).toThrow(
      "<JokiColorPickerChannelInput> must be used inside <JokiColorPicker>",
    );
    expect(() => render(JokiColorPickerSwatch)).toThrow(
      "<JokiColorPickerSwatch> must be used inside <JokiColorPicker>",
    );
    expect(() => render(JokiColorPickerEyeDropper)).toThrow(
      "<JokiColorPickerEyeDropper> must be used inside <JokiColorPicker>",
    );
    expect(() => render(JokiColorPickerSwatches)).toThrow(
      "<JokiColorPickerSwatches> must be used inside <JokiColorPicker>",
    );
    expect(() => render(JokiColorPickerSwatchItem, { props: { value: "#ff0000" } })).toThrow(
      "<JokiColorPickerSwatchItem> must be used inside <JokiColorPicker>",
    );
  });

  test("text input commits CSS colors on Enter or blur, guards IME Enter, and reverts invalid text or dirty Escape", async () => {
    render(ColorPickerShowcase, { props: { defaultValue: "#3b82f6", inForm: true } });
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Color value" });
    expect(input.value).toBe("#3b82f6");
    expect(input.getAttribute("autocomplete")).toBe("off");
    expect(input.getAttribute("autocorrect")).toBe("off");
    expect(input.getAttribute("autocapitalize")).toBe("off");
    expect(input.getAttribute("spellcheck")).toBe("false");

    await userEvent.clear(input);
    await userEvent.type(input, "rebeccapurple");
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true, cancelable: true }));
    await nextTick();
    expect(input.value).toBe("rebeccapurple");
    expect(screen.getByTestId("value").textContent).toBe("#3b82f6");

    await userEvent.keyboard("{Enter}");
    expect(input.value).toBe("#663399");
    expect(screen.getByTestId("value").textContent).toBe("#663399");
    expect(screen.getByTestId("commits").textContent).toBe("#663399:input-commit");

    await userEvent.clear(input);
    await userEvent.type(input, "not a color");
    await userEvent.tab();
    expect(input.value).toBe("#663399");
    expect(screen.getByTestId("value").textContent).toBe("#663399");

    await userEvent.clear(input);
    await userEvent.type(input, "#00ff00");
    await userEvent.keyboard("{Escape}");
    expect(input.value).toBe("#663399");
    expect(screen.getByTestId("value").textContent).toBe("#663399");

    await userEvent.clear(input);
    await userEvent.type(input, "#000000");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("value").textContent).toBe("#000000");

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(input.value).toBe("#3b82f6"));

    await userEvent.clear(input);
    await userEvent.type(input, "#ef4444");
    const alphaBox = sliderTrack("alpha").getBoundingClientRect();
    const alphaPid = pointerDown(sliderTrack("alpha"), alphaBox.left + alphaBox.width / 2, alphaBox.top + alphaBox.height / 2);
    await nextTick();
    await pointerUp(alphaBox.left + alphaBox.width / 2, alphaBox.top + alphaBox.height / 2, alphaPid);
    expect(screen.getByTestId("value").textContent).toMatch(/^#ef4444[78][0-9a-f]$/);
    expect(input.value).toBe(screen.getByTestId("value").textContent);
  });

  test("controlled form reset without defaultValue discards active draft and reconciles visible inputs to modelValue", async () => {
    const controlledModel = shallowRef("#ff0000");
    const controlledDraftDrag = render(
      withProps(ColorPickerShowcase, () => ({
        modelValue: controlledModel.value,
        "onUpdate:modelValue": (next: string) => {
          controlledModel.value = next;
        },
        inForm: true,
        channelInputChannel: "alpha" as const,
      })),
    );
    const draftInput = screen.getByRole<HTMLInputElement>("textbox", { name: "Color value" });
    await userEvent.clear(draftInput);
    await userEvent.type(draftInput, "#00ff00");
    const hueBox = sliderTrack("hue").getBoundingClientRect();
    const huePid = pointerDown(sliderTrack("hue"), hueBox.left, hueBox.top + hueBox.height / 2);
    await nextTick();
    await pointerUp(hueBox.left, hueBox.top + hueBox.height / 2, huePid);
    await nextTick();
    expect(controlledModel.value).toBe("#ff0000");
    expect(draftInput.value).toBe("#ff0000");
    expect(screen.getByTestId("commits").textContent).toBe("#00ff00:input-commit,#ff0000:track-press");
    controlledDraftDrag.unmount();

    const view = render(ColorPickerShowcase, {
      props: { modelValue: "#3b82f6", inForm: true, channelInputChannel: "alpha" },
    });
    const textInput = screen.getByRole<HTMLInputElement>("textbox", { name: "Color value" });
    const alphaInput = screen.getByRole<HTMLInputElement>("spinbutton", { name: "Alpha" });
    expect(textInput.value).toBe("#3b82f6");
    expect(alphaInput.value).toBe("100");

    await view.rerender({ modelValue: "#ef444480", inForm: true, channelInputChannel: "alpha" });
    expect(textInput.value).toBe("#ef444480");
    expect(alphaInput.value).toBe("50");

    await userEvent.clear(textInput);
    await userEvent.type(textInput, "#00ff00");
    document.querySelector<HTMLFormElement>("form")!.reset();
    await waitFor(() => {
      expect(textInput.value).toBe("#ef444480");
      expect(alphaInput.value).toBe("50");
    });
    await userEvent.tab();
    expect(textInput.value).toBe("#ef444480");
    expect(screen.getByTestId("commits").textContent).toBe("");
    view.unmount();
  });

  test("channel input edits a channel in its own units, formats on-step, and re-syncs when unfocused", async () => {
    const alphaView = render(ColorPickerShowcase, {
      props: { defaultValue: "#3b82f6", channelInputChannel: "alpha" },
    });
    const alpha = screen.getByRole<HTMLInputElement>("spinbutton", { name: "Alpha" });
    expect(alpha.value).toBe("100");
    expect(alpha.getAttribute("inputmode")).toBe("decimal");
    expect(alpha.getAttribute("data-channel")).toBe("alpha");

    await userEvent.clear(alpha);
    await userEvent.type(alpha, "50");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Color value" }).value).toBe("#3b82f680");
    expect(sliderThumb("Alpha").getAttribute("aria-valuetext")).toBe("50%");
    expect(screen.getByTestId("commits").textContent).toBe("#3b82f680:input-commit");

    await userEvent.clear(alpha);
    await userEvent.type(alpha, "250");
    await userEvent.tab();
    expect(alpha.value).toBe("100");
    expect(screen.getByTestId("value").textContent).toBe("#3b82f6");

    sliderThumb("Alpha").focus();
    await userEvent.keyboard("{Home}");
    expect(alpha.value).toBe("0");
    alphaView.unmount();

    const rgbView = render(ColorPickerShowcase, {
      props: { space: "srgb", defaultValue: "rgb(10 20 30)", channelInputChannel: "red" },
    });
    const red = screen.getByRole<HTMLInputElement>("spinbutton", { name: "Red" });
    expect(red.getAttribute("max")).toBe("255");
    expect(red.value).toBe("10");
    await userEvent.clear(red);
    await userEvent.type(red, "255");
    await userEvent.tab();
    expect(screen.getByTestId("value").textContent).toBe("rgb(255 20 30)");
    rgbView.unmount();

    const oklchView = render(ColorPickerShowcase, {
      props: { space: "oklch", defaultValue: "oklch(0.7 0.1 150)", gamut: false, channelInputChannel: "chroma" },
    });
    const chroma = screen.getByRole<HTMLInputElement>("spinbutton", { name: "Chroma" });
    expect(chroma.getAttribute("max")).toBe("0.4");
    expect(chroma.getAttribute("step")).toBe("0.001");
    expect(chroma.value).toBe("0.1");
    oklchView.unmount();
  });

  test("swatch shows live color variable and label; swatches rove in LTR/RTL, match perceptually, and guard CSS injection", async () => {
    const view = render(ColorPickerShowcase, {
      props: { defaultValue: "#3b82f6" },
    });
    await nextTick();
    const liveSwatch = screen.getByRole("img", { name: "blue" });
    expect(liveSwatch.style.getPropertyValue("--joki-color-picker-color")).toContain("hsl(");

    const red = screen.getByRole("option", { name: "vivid red" });
    const green = screen.getByRole("option", { name: "green" });
    const blue = screen.getByRole("option", { name: "blue" });
    expect(blue.getAttribute("aria-selected")).toBe("true");
    expect(blue.getAttribute("data-state")).toBe("checked");
    expect(blue.getAttribute("tabindex")).toBe("0");
    expect(red.getAttribute("data-state")).toBe("unchecked");
    expect(red.getAttribute("tabindex")).toBe("-1");

    red.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(green);
    await userEvent.keyboard("{Enter}");
    expect(green.getAttribute("aria-selected")).toBe("true");
    expect(green.getAttribute("data-state")).toBe("checked");
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Color value" }).value).toBe("#22c55e");
    expect(screen.getByTestId("commits").textContent).toBe("#22c55e:item-press");
    expect(red.getAttribute("tabindex")).toBe("-1");
    expect(liveSwatch.getAttribute("aria-label")).toBe("green");

    await userEvent.keyboard("{End}");
    const yellow = screen.getByRole("option", { name: "yellow" });
    expect(document.activeElement).toBe(yellow);
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(yellow);
    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(red);
    view.unmount();

    const injectionView = render(ColorPickerShowcase, {
      props: {
        defaultValue: "#0000ff",
        swatches: ["rgb(0 0 255)", "red;position:fixed;inset:0"],
      },
    });
    const matchedBlue = screen.getByRole("option", { name: "vivid blue" });
    expect(matchedBlue.getAttribute("aria-selected")).toBe("true");
    expect(matchedBlue.getAttribute("data-state")).toBe("checked");
    expect(matchedBlue.style.getPropertyValue("--joki-color-picker-color")).toBe("rgb(0 0 255)");

    const injected = screen.getByRole("option", { name: "red;position:fixed;inset:0" });
    expect(injected.style.getPropertyValue("--joki-color-picker-color")).toBe("");
    expect(injected.getAttribute("style")).toBeNull();
    injectionView.unmount();

    const oogOklch = render(ColorPickerShowcase, {
      props: {
        space: "oklch",
        format: "oklch",
        defaultValue: "oklch(0.5 0.05 150)",
        swatches: ["oklch(0.7 0.3 150)", "#3b82f6"],
      },
    });
    const vividOption = screen.getAllByRole("option")[0]!;
    await userEvent.click(vividOption);
    expect(vividOption.getAttribute("aria-selected")).toBe("true");
    expect(vividOption.getAttribute("data-state")).toBe("checked");
    oogOklch.unmount();
  });

  test("EyeDropper picks colors, aborts on lock or unmount ignoring late settlements, and marks unsupported browsers", async () => {
    const win = window as unknown as {
      EyeDropper?: new () => { open: (options?: { signal?: AbortSignal }) => Promise<{ sRGBHex: string }> };
    };
    const originalEyeDropper = win.EyeDropper;
    try {
      delete win.EyeDropper;
      const unsupported = render(ColorPickerShowcase, { props: { defaultValue: "#3b82f6" } });
      const unsupportedBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Pick color" });
      await waitFor(() => expect(unsupportedBtn.hasAttribute("data-unsupported")).toBe(true));
      expect(unsupportedBtn.disabled).toBe(true);
      unsupported.unmount();

      let resolvePick: ((val: { sRGBHex: string }) => void) | undefined;
      let rejectPick: ((err: unknown) => void) | undefined;
      let capturedSignal: AbortSignal | undefined;
      let shouldThrowSync = false;
      win.EyeDropper = class MockEyeDropper {
        open(options?: { signal?: AbortSignal }) {
          if (shouldThrowSync) {
            throw new DOMException("No user gesture", "NotAllowedError");
          }
          capturedSignal = options?.signal;
          return new Promise<{ sRGBHex: string }>((resolve, reject) => {
            resolvePick = resolve;
            rejectPick = reject;
          });
        }
      };

      const supported = render(ColorPickerShowcase, {
        props: { defaultValue: "#3b82f6", secondEyeDropper: true },
      });
      const pickBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Pick color" });
      await waitFor(() => expect(pickBtn.disabled).toBe(false));
      expect(pickBtn.hasAttribute("data-unsupported")).toBe(false);

      shouldThrowSync = true;
      await userEvent.click(pickBtn);
      await nextTick();
      shouldThrowSync = false;

      await userEvent.click(pickBtn);
      expect(capturedSignal?.aborted).toBe(false);
      await supported.rerender({ defaultValue: "#3b82f6", secondEyeDropper: false });
      expect(capturedSignal?.aborted).toBe(false);
      resolvePick?.({ sRGBHex: "#10b981" });
      await waitFor(() => expect(screen.getByTestId("value").textContent).toBe("#10b981"));
      expect(screen.getByTestId("commits").textContent).toBe("#10b981:eye-dropper-pick");

      await userEvent.click(pickBtn);
      rejectPick?.(new DOMException("Aborted", "AbortError"));
      await nextTick();
      expect(screen.getByTestId("value").textContent).toBe("#10b981");

      await userEvent.click(pickBtn);
      const lockedSignal = capturedSignal;
      const staleResolve = resolvePick;
      await supported.rerender({ defaultValue: "#3b82f6", readonly: true });
      expect(lockedSignal?.aborted).toBe(true);
      staleResolve?.({ sRGBHex: "#ff0000" });
      await nextTick();
      expect(screen.getByTestId("value").textContent).toBe("#10b981");

      await supported.rerender({ defaultValue: "#3b82f6", readonly: false });
      await userEvent.click(pickBtn);
      const unmountSignal = capturedSignal;
      supported.unmount();
      expect(unmountSignal?.aborted).toBe(true);
    } finally {
      if (originalEyeDropper === undefined) delete win.EyeDropper;
      else win.EyeDropper = originalEyeDropper;
    }
  });

  test("composes with JokiPopover so dirty Escape reverts input while keeping popover open and clean Escape closes it", async () => {
    render(ColorPickerPopover);
    const trigger = screen.getByRole("button", { name: "Background" });
    expect(trigger.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("green");

    await userEvent.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Background picker" });
    expect(dialog).toBeTruthy();

    const hexInput = screen.getByRole<HTMLInputElement>("textbox", { name: "Hex" });
    expect(hexInput.value).toBe("#22c55e");

    await userEvent.clear(hexInput);
    await userEvent.type(hexInput, "#ef4444");
    await userEvent.keyboard("{Escape}");
    expect(hexInput.value).toBe("#22c55e");
    expect(screen.getByRole("dialog", { name: "Background picker" })).toBeTruthy();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Background picker" })).toBeNull());
    expect(document.activeElement).toBe(trigger);

    await userEvent.click(trigger);
    await screen.findByRole("dialog", { name: "Background picker" });
    await userEvent.click(screen.getByRole("option", { name: "vivid red" }));
    expect(screen.getByTestId("popover-value").textContent).toBe("#ef4444");
    expect(trigger.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("vivid red");
  });

  test("passes WAI-ARIA listbox pattern checks in both directions for JokiColorPickerSwatches", async () => {
    await checkPatternInBothDirections("listbox", async (container) => {
      render(ColorPickerShowcase, {
        container,
        props: { defaultValue: "#3b82f6", swatchesOnly: true },
      });
    });

    const roView = render(ColorPickerShowcase, {
      props: { defaultValue: "#3b82f6", swatchesOnly: true, readonly: true },
    });
    await checkPattern(roView.container, "listbox");
    roView.unmount();
  });

  test("passes WAI-ARIA slider pattern checks in both directions for horizontal, vertical, and readonly channel sliders", async () => {
    await checkPatternInBothDirections("slider", async (container) => {
      render(ColorPickerShowcase, {
        container,
        props: { defaultValue: "#3b82f6", sliderOnly: true, sliderChannel: "hue", orientation: "horizontal" },
      });
    });

    await checkPatternInBothDirections("slider", async (container) => {
      render(ColorPickerShowcase, {
        container,
        props: { defaultValue: "#3b82f6", sliderOnly: true, sliderChannel: "alpha", orientation: "vertical" },
      });
    });

    const roView = render(ColorPickerShowcase, {
      props: { defaultValue: "#3b82f6", sliderOnly: true, sliderChannel: "hue", readonly: true },
    });
    await checkPattern(roView.container, "slider");
    roView.unmount();
  });
});

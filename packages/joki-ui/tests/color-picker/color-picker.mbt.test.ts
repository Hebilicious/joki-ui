import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import { createColorPickerController } from "../../src/color-picker/color-picker-context.js";
import { isInGamut } from "../../src/color-picker/color-gamut.js";
import { parseColor } from "../../src/color-picker/color-parse.js";
import ColorPickerMbt from "./fixtures/ColorPickerMbt.vue";
import {
  INITIAL_HEX,
  INITIAL_OKLCH,
  SWATCHES,
  colorPickerModel,
  expectedSwatch,
  oklchControlledModel,
  type AreaKey,
  type DragSource,
  type LockKind,
  type OklchChromaBand,
  type SliderKey,
  type SwatchHex,
} from "./color-picker.model.ts";

interface ColorPickerObservation {
  readonly value: string;
  readonly inputValue: string;
  readonly hueRounded: number;
  readonly satRounded: number;
  readonly valRounded: number;
  readonly dragging: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly selectedSwatch: SwatchHex | null;
  readonly commitsOnEvent: number;
}

interface OklchObservation {
  readonly exactValue: string | null;
  readonly inputMatchesHidden: boolean;
  readonly hueBand: "green" | "blue";
  readonly chromaBand: OklchChromaBand;
  readonly lightnessBand: "70" | "60";
  readonly outOfGamut: boolean;
  readonly dragging: boolean;
  readonly inGamut: boolean;
  readonly commitsOnEvent: number;
}

const KNOWN_OKLCH = new Set([INITIAL_OKLCH, "oklch(0.6 0.12 250)"]);

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function readAreaBrightness(thumb: Element): number {
  const match = /Brightness (\d+)%/.exec(thumb.getAttribute("aria-valuetext") ?? "");
  return match === null ? -1 : Number(match[1]);
}

function readOklchLightnessBand(thumb: Element): "70" | "60" {
  const match = /Lightness ([\d.]+)%/.exec(thumb.getAttribute("aria-valuetext") ?? "");
  const lightness = match === null ? -1 : Number(match[1]);
  return Math.abs(lightness - 60) < Math.abs(lightness - 70) ? "60" : "70";
}

function classifyOklchChroma(chroma: number): OklchChromaBand {
  if (Math.abs(chroma - 0.1) < 0.005) return "initial-0.1";
  if (Math.abs(chroma - 0.12) < 0.005) return "blue-0.12";
  if (chroma >= 0.35) return "oog-0.38";
  return "srgb-edge";
}

function readOklchHueBand(cssText: string): "green" | "blue" {
  const match = /oklch\([^)]+\s([\d.]+)\)/.exec(cssText);
  const hue = match === null ? 0 : Number(match[1]);
  return hue > 200 ? "blue" : "green";
}

function createColorPickerSut() {
  return createSut(colorPickerModel, {
    create: () => {
      const controller = createColorPickerController();
      const cancelChanges = shallowRef(false);
      const lockKind = shallowRef<LockKind>("none");
      let commitsOnEvent = 0;
      let pointerId = 1;
      let activePointerId = 0;
      let activeSource: DragSource | null = null;
      let resetHandled = false;

      const view = render(
        withProps(ColorPickerMbt, () => ({
          defaultValue: INITIAL_HEX,
          disabled: lockKind.value === "disabled",
          readonly: lockKind.value === "readonly",
          cancelChanges: cancelChanges.value,
          controller,
          onCommit: () => {
            commitsOnEvent += 1;
          },
        })),
      );

      const rootEl = () => view.container.querySelector<HTMLElement>(".mbt-root")!;
      const areaEl = () => view.container.querySelector<HTMLElement>(".mbt-area")!;
      const areaThumb = () => screen.getByRole("slider", { name: "Saturation and brightness" });
      const hueSliderEl = () => view.container.querySelector<HTMLElement>(".mbt-hue-slider")!;
      const hueThumb = () => screen.getByRole("slider", { name: "Hue" });
      const textInput = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Color value" });
      const hiddenEl = () => view.container.querySelector<HTMLInputElement>('input[type="hidden"]')!;
      const formEl = () => view.container.querySelector<HTMLFormElement>("form")!;
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });
      const swatchOptions = () => [...view.container.querySelectorAll<HTMLElement>('[role="option"]')];

      const pointFor = (source: DragSource, fraction: number) => {
        const el = source === "area" ? areaEl() : hueSliderEl();
        const rect = el.getBoundingClientRect();
        return {
          clientX: rect.left + rect.width * fraction,
          clientY: source === "area" ? rect.top + rect.height * fraction : rect.top + rect.height / 2,
        };
      };

      return {
        events: {
          SLIDER_KEY: async ({ key }) => {
            commitsOnEvent = 0;
            const shiftKey = key === "Shift+ArrowLeft";
            const rawKey = shiftKey ? "ArrowLeft" : key;
            hueThumb().focus();
            hueThumb().dispatchEvent(
              new KeyboardEvent("keydown", { key: rawKey, shiftKey, bubbles: true, cancelable: true }),
            );
            await nextTick();
          },
          AREA_KEY: async ({ key }) => {
            commitsOnEvent = 0;
            areaThumb().focus();
            areaThumb().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
            await nextTick();
          },
          DRAG_START: async ({ source, fraction }) => {
            commitsOnEvent = 0;
            activeSource = source;
            activePointerId = ++pointerId;
            const { clientX, clientY } = pointFor(source, fraction);
            const target = source === "area" ? areaEl() : hueSliderEl();
            target.dispatchEvent(
              new PointerEvent("pointerdown", {
                pointerId: activePointerId,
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
            await nextTick();
          },
          DRAG_MOVE: async ({ fraction }) => {
            commitsOnEvent = 0;
            if (activeSource === null) return;
            const { clientX, clientY } = pointFor(activeSource, fraction);
            document.dispatchEvent(
              new PointerEvent("pointermove", {
                pointerId: activePointerId,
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
          },
          DRAG_END: async () => {
            commitsOnEvent = 0;
            document.dispatchEvent(
              new PointerEvent("pointerup", {
                pointerId: activePointerId,
                pointerType: "mouse",
                button: 0,
                buttons: 0,
                isPrimary: true,
                bubbles: true,
              }),
            );
            activeSource = null;
            await nextTick();
          },
          DRAG_CANCEL: async () => {
            commitsOnEvent = 0;
            document.dispatchEvent(
              new PointerEvent("pointercancel", {
                pointerId: activePointerId,
                pointerType: "mouse",
                isPrimary: true,
                bubbles: true,
              }),
            );
            activeSource = null;
            await nextTick();
          },
          TEXT_TYPE: async ({ text }) => {
            commitsOnEvent = 0;
            const input = textInput();
            input.focus();
            input.value = text;
            input.dispatchEvent(new Event("input", { bubbles: true }));
            await nextTick();
          },
          TEXT_ENTER: async () => {
            commitsOnEvent = 0;
            const input = textInput();
            input.focus();
            input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            await nextTick();
          },
          TEXT_BLUR: async () => {
            commitsOnEvent = 0;
            const input = textInput();
            input.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: outsideEl() }));
            outsideEl().focus();
            await nextTick();
          },
          TEXT_ESCAPE: async () => {
            commitsOnEvent = 0;
            const input = textInput();
            input.focus();
            input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            await nextTick();
          },
          PICK_SWATCH: async ({ value }) => {
            commitsOnEvent = 0;
            const index = SWATCHES.indexOf(value);
            const option = swatchOptions()[index];
            option?.click();
            await nextTick();
          },
          CONTROLLER_SET: async ({ value }) => {
            commitsOnEvent = 0;
            controller.setValue(value);
            await nextTick();
          },
          SET_CANCEL: async ({ cancel }) => {
            commitsOnEvent = 0;
            cancelChanges.value = cancel;
            await nextTick();
          },
          SET_LOCK: async ({ lockKind: next }) => {
            commitsOnEvent = 0;
            lockKind.value = next;
            await nextTick();
          },
          FORM_RESET: async () => {
            commitsOnEvent = 0;
            resetHandled = false;
            const expectedHex = cancelChanges.value ? hiddenEl().value : INITIAL_HEX;
            formEl().addEventListener("reset", () => {
              resetHandled = true;
            }, { once: true });
            formEl().reset();
            await waitFor(() => {
              expect(resetHandled).toBe(true);
              expect(hiddenEl().value).toBe(expectedHex);
              expect(textInput().value).toBe(expectedHex);
            });
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): ColorPickerObservation => {
          const selectedIdx = swatchOptions().findIndex(
            (el) => el.getAttribute("aria-selected") === "true" && el.getAttribute("data-state") === "checked",
          );
          return {
            value: hiddenEl().value,
            inputValue: textInput().value,
            hueRounded: Math.round(Number(hueThumb().getAttribute("aria-valuenow"))),
            satRounded: Math.round(Number(areaThumb().getAttribute("aria-valuenow"))),
            valRounded: readAreaBrightness(areaThumb()),
            dragging: rootEl().hasAttribute("data-dragging"),
            disabled: rootEl().hasAttribute("data-disabled"),
            readonly: rootEl().hasAttribute("data-readonly"),
            selectedSwatch: selectedIdx === -1 ? null : SWATCHES[selectedIdx]!,
            commitsOnEvent,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): ColorPickerObservation => ({
      value: snapshot.context.value,
      inputValue: snapshot.context.draftText ?? snapshot.context.value,
      hueRounded: Math.round(snapshot.context.hsv.hue),
      satRounded: Math.round(snapshot.context.hsv.sat),
      valRounded: Math.round(snapshot.context.hsv.val),
      dragging: snapshot.matches("dragging"),
      disabled: snapshot.context.lockKind === "disabled",
      readonly: snapshot.context.lockKind === "readonly",
      selectedSwatch: expectedSwatch(snapshot.context.value),
      commitsOnEvent: snapshot.context.committedOnLastEvent ? 1 : 0,
    }),
  });
}

function createOklchControlledSut() {
  return createSut(oklchControlledModel, {
    create: () => {
      const modelValue = shallowRef(INITIAL_OKLCH);
      const cancelChanges = shallowRef(false);
      let commitsOnEvent = 0;
      let pointerId = 10;
      let activePointerId = 0;

      const view = render(
        withProps(ColorPickerMbt, () => ({
          space: "oklch" as const,
          modelValue: modelValue.value,
          cancelChanges: cancelChanges.value,
          onUpdateModelValue: (next: string) => {
            modelValue.value = next;
          },
          onCommit: () => {
            commitsOnEvent += 1;
          },
        })),
      );

      const rootEl = () => view.container.querySelector<HTMLElement>(".mbt-root")!;
      const areaEl = () => view.container.querySelector<HTMLElement>(".mbt-area")!;
      const areaThumb = () => screen.getByRole("slider", { name: "Chroma and lightness" });
      const textInput = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Color value" });
      const hiddenEl = () => view.container.querySelector<HTMLInputElement>('input[type="hidden"]')!;

      const pointAt = (chromaFraction: number) => {
        const rect = areaEl().getBoundingClientRect();
        return {
          clientX: rect.left + rect.width * chromaFraction,
          clientY: rect.top + rect.height * 0.3,
        };
      };

      return {
        events: {
          AREA_DRAG_START: async ({ chromaFraction }) => {
            commitsOnEvent = 0;
            activePointerId = ++pointerId;
            const { clientX, clientY } = pointAt(chromaFraction);
            areaEl().dispatchEvent(
              new PointerEvent("pointerdown", {
                pointerId: activePointerId,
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
            await nextTick();
          },
          AREA_DRAG_MOVE: async ({ chromaFraction }) => {
            commitsOnEvent = 0;
            const { clientX, clientY } = pointAt(chromaFraction);
            document.dispatchEvent(
              new PointerEvent("pointermove", {
                pointerId: activePointerId,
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
          },
          AREA_DRAG_END: async () => {
            commitsOnEvent = 0;
            document.dispatchEvent(
              new PointerEvent("pointerup", {
                pointerId: activePointerId,
                pointerType: "mouse",
                button: 0,
                buttons: 0,
                isPrimary: true,
                bubbles: true,
              }),
            );
            await nextTick();
          },
          AREA_KEY_END: async () => {
            commitsOnEvent = 0;
            areaThumb().focus();
            areaThumb().dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true }));
            await nextTick();
          },
          MODEL_SET: async ({ value }) => {
            commitsOnEvent = 0;
            modelValue.value = value;
            await nextTick();
          },
          SET_CANCEL: async ({ cancel }) => {
            commitsOnEvent = 0;
            cancelChanges.value = cancel;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): OklchObservation => {
          const hiddenVal = hiddenEl().value;
          const parsed = parseColor(hiddenVal);
          const thumb = areaThumb();
          const thumbChroma = Number(thumb.getAttribute("aria-valuenow"));
          return {
            exactValue: KNOWN_OKLCH.has(hiddenVal) ? hiddenVal : null,
            inputMatchesHidden: textInput().value === hiddenVal,
            hueBand: readOklchHueBand(hiddenVal),
            chromaBand: classifyOklchChroma(thumbChroma),
            lightnessBand: readOklchLightnessBand(thumb),
            outOfGamut: rootEl().hasAttribute("data-out-of-gamut"),
            dragging: rootEl().hasAttribute("data-dragging"),
            inGamut: parsed !== null && isInGamut(parsed, "srgb"),
            commitsOnEvent,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): OklchObservation => ({
      exactValue: snapshot.context.exactValue,
      inputMatchesHidden: true,
      hueBand: snapshot.context.hueBand,
      chromaBand: snapshot.context.chromaBand,
      lightnessBand: snapshot.context.lightnessBand,
      outOfGamut: snapshot.context.outOfGamut,
      dragging: snapshot.matches("dragging"),
      inGamut: true,
      commitsOnEvent: snapshot.context.committedOnLastEvent ? 1 : 0,
    }),
  });
}

describe("JokiColorPicker model-based tests", () => {
  test("covers drag, keyboard, mid-drag lock, and canceled changes", async () => {
    const { coverage } = await testPaths(colorPickerModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify({
          state: snapshot.value,
          dragSource: snapshot.context.dragSource,
          cancel: snapshot.context.cancelChanges,
          lock: snapshot.context.lockKind,
          committed: snapshot.context.committedOnLastEvent,
        }),
      events: {
        SLIDER_KEY: [
          { case: "right", generate: fc.constant({ key: "ArrowRight" as const }) },
          { case: "shift-left", generate: fc.constant({ key: "Shift+ArrowLeft" as const }) },
        ],
        AREA_KEY: [
          { case: "home", generate: fc.constant({ key: "Home" as const }) },
          { case: "end", generate: fc.constant({ key: "End" as const }) },
        ],
        DRAG_START: [
          { case: "area", generate: fc.constant({ source: "area" as const, fraction: 0.25 }) },
          { case: "slider", generate: fc.constant({ source: "slider" as const, fraction: 0.5 }) },
        ],
        DRAG_MOVE: [{ case: "move", generate: fc.constant({ fraction: 0.75 }) }],
        TEXT_TYPE: [{ case: "valid", generate: fc.constant({ text: "rebeccapurple" }) }],
        PICK_SWATCH: [{ case: "green", generate: fc.constant({ value: "#22c55e" as const }) }],
        CONTROLLER_SET: [{ case: "purple", generate: fc.constant({ value: "#663399" }) }],
        SET_CANCEL: [
          { case: "on", generate: fc.constant({ cancel: true }) },
          { case: "off", generate: fc.constant({ cancel: false }) },
        ],
        SET_LOCK: [
          { case: "readonly", generate: fc.constant({ lockKind: "readonly" as const }) },
          { case: "none", generate: fc.constant({ lockKind: "none" as const }) },
        ],
      },
      cover: {
        requirements: {
          "area drag moves and commits once on end": [
            ({ event }) => event.type === "DRAG_START" && event.source === "area",
            ({ event }) => event.type === "DRAG_MOVE",
            ({ event, snapshots }) =>
              event.type === "DRAG_END" && snapshots.at(-1)!.context.committedOnLastEvent === true,
          ],
          "slider drag cancels cleanly": [
            ({ event }) => event.type === "DRAG_START" && event.source === "slider",
            ({ event }) => event.type === "DRAG_CANCEL",
          ],
          "mid-drag lock cancels active drag and commits once": [
            ({ event }) => event.type === "DRAG_START",
            ({ event, snapshots }) =>
              event.type === "SET_LOCK" &&
              event.lockKind === "readonly" &&
              snapshots[0]!.matches("dragging") &&
              snapshots.at(-1)!.matches("locked"),
            ({ event }) => event.type === "SET_LOCK" && event.lockKind === "none",
          ],
          "canceled change blocks slider key and area home/end preserves hue": [
            ({ event }) => event.type === "SET_CANCEL" && event.cancel === true,
            ({ event }) => event.type === "SLIDER_KEY" && event.key === "ArrowRight",
            ({ event }) => event.type === "SET_CANCEL" && event.cancel === false,
            ({ event }) => event.type === "SLIDER_KEY" && event.key === "Shift+ArrowLeft",
            ({ event }) => event.type === "AREA_KEY" && event.key === "Home",
            ({ event }) => event.type === "AREA_KEY" && event.key === "End",
          ],
        },
      },
      sut: createColorPickerSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("covers text edit/commit/revert, swatch selection, controller setValue, and form reset", async () => {
    const { coverage } = await testPaths(colorPickerModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify({
          state: snapshot.value,
          value: snapshot.context.value,
          draft: snapshot.context.draftText,
          lock: snapshot.context.lockKind,
        }),
      events: {
        SLIDER_KEY: [{ case: "end", generate: fc.constant({ key: "End" as const }) }],
        AREA_KEY: [{ case: "home", generate: fc.constant({ key: "Home" as const }) }],
        DRAG_START: [{ case: "slider", generate: fc.constant({ source: "slider" as const, fraction: 0.5 }) }],
        DRAG_MOVE: [{ case: "move", generate: fc.constant({ fraction: 0.25 }) }],
        TEXT_TYPE: [
          { case: "valid", generate: fc.constant({ text: "rebeccapurple" }) },
          { case: "invalid", generate: fc.constant({ text: "not a color" }) },
        ],
        PICK_SWATCH: [{ case: "green", generate: fc.constant({ value: "#22c55e" as const }) }],
        CONTROLLER_SET: [{ case: "purple", generate: fc.constant({ value: "#663399" }) }],
        SET_CANCEL: [{ case: "off", generate: fc.constant({ cancel: false }) }],
        SET_LOCK: [{ case: "none", generate: fc.constant({ lockKind: "none" as const }) }],
      },
      cover: {
        requirements: {
          "text input commits valid color on Enter": [
            ({ event }) => event.type === "TEXT_TYPE" && event.text === "rebeccapurple",
            ({ event, snapshots }) =>
              event.type === "TEXT_ENTER" && snapshots.at(-1)!.context.value === "#663399",
          ],
          "text input reverts invalid text on blur": [
            ({ event }) => event.type === "TEXT_TYPE" && event.text === "not a color",
            ({ event, snapshots }) =>
              event.type === "TEXT_BLUR" && snapshots.at(-1)!.context.draftText === null,
          ],
          "text input reverts draft on Escape": [
            ({ event }) => event.type === "TEXT_TYPE",
            ({ event, snapshots }) =>
              event.type === "TEXT_ESCAPE" && snapshots.at(-1)!.context.draftText === null,
          ],
          "swatch selection, controller setValue, and form reset": [
            ({ event }) => event.type === "PICK_SWATCH",
            ({ event }) => event.type === "CONTROLLER_SET",
            ({ event, snapshots }) =>
              event.type === "FORM_RESET" && snapshots.at(-1)!.context.value === INITIAL_HEX,
          ],
        },
      },
      sut: createColorPickerSut(),
    });

    assertTestCoverage(coverage, { sutComparisons: 1 });
  });

  test("controlled OKLCH gamut snap stays consistent across out-of-gamut drags, keyboard End, external v-model, and cancel", async () => {
    const { coverage } = await testPaths(oklchControlledModel, {
      samples: 1,
      events: {
        AREA_DRAG_START: [{ case: "in-gamut", generate: fc.constant({ chromaFraction: 0.25 }) }],
        AREA_DRAG_MOVE: [{ case: "out-of-gamut", generate: fc.constant({ chromaFraction: 0.95 }) }],
        MODEL_SET: [{ case: "blue", generate: fc.constant({ value: "oklch(0.6 0.12 250)" }) }],
        SET_CANCEL: [
          { case: "on", generate: fc.constant({ cancel: true }) },
          { case: "off", generate: fc.constant({ cancel: false }) },
        ],
      },
      cover: {
        requirements: {
          "out-of-gamut drag marks data-out-of-gamut and snaps into sRGB on release": [
            ({ event }) => event.type === "AREA_DRAG_START",
            ({ event, snapshots }) =>
              event.type === "AREA_DRAG_MOVE" && snapshots.at(-1)!.context.outOfGamut === true,
            ({ event, snapshots }) =>
              event.type === "AREA_DRAG_END" && snapshots.at(-1)!.context.outOfGamut === false,
          ],
          "keyboard End snaps immediately and external v-model updates stay in sync": [
            ({ event }) => event.type === "AREA_KEY_END",
            ({ event, snapshots }) =>
              event.type === "MODEL_SET" && snapshots.at(-1)!.context.exactValue === "oklch(0.6 0.12 250)",
          ],
          "canceled valueChange keeps controlled value intact": [
            ({ event }) => event.type === "SET_CANCEL" && event.cancel === true,
            ({ event }) => event.type === "AREA_KEY_END",
            ({ event }) => event.type === "SET_CANCEL" && event.cancel === false,
          ],
        },
      },
      sut: createOklchControlledSut(),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of drags, keys, text edits, swatches, controller, cancel, lock, and form reset match the model", async () => {
    const { coverage } = await propertyTest(colorPickerModel, {
      seed: 2026,
      numRuns: 14,
      maxCommands: 12,
      events: {
        SLIDER_KEY: {
          generate: fc.record({ key: fc.constantFrom<SliderKey>("ArrowRight", "Shift+ArrowLeft", "Home", "End") }),
          offModel: "unsendable",
        },
        AREA_KEY: {
          generate: fc.record({ key: fc.constantFrom<AreaKey>("ArrowUp", "ArrowLeft", "Home", "End") }),
          offModel: "unsendable",
        },
        DRAG_START: {
          generate: fc.record({
            source: fc.constantFrom<DragSource>("area", "slider"),
            fraction: fc.constantFrom(0.25, 0.5, 0.75),
          }),
          offModel: "unsendable",
        },
        DRAG_MOVE: {
          generate: fc.record({ fraction: fc.constantFrom(0.25, 0.5, 0.75) }),
          offModel: "unsendable",
        },
        DRAG_END: { generate: fc.constant({}), offModel: "unsendable" },
        DRAG_CANCEL: { generate: fc.constant({}), offModel: "unsendable" },
        TEXT_TYPE: {
          generate: fc.record({ text: fc.constantFrom("rebeccapurple", "not a color", "#22c55e") }),
          offModel: "unsendable",
        },
        TEXT_ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        TEXT_BLUR: { generate: fc.constant({}), offModel: "unsendable" },
        TEXT_ESCAPE: { generate: fc.constant({}), offModel: "unsendable" },
        PICK_SWATCH: {
          generate: fc.record({ value: fc.constantFrom<SwatchHex>("#ef4444", "#22c55e", "#3b82f6") }),
          offModel: "unsendable",
        },
        CONTROLLER_SET: {
          generate: fc.record({ value: fc.constantFrom("#663399", "invalid", "#ef4444") }),
          offModel: "unsendable",
        },
        SET_CANCEL: fc.record({ cancel: fc.boolean() }),
        SET_LOCK: fc.record({ lockKind: fc.constantFrom<LockKind>("none", "disabled", "readonly") }),
        FORM_RESET: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createColorPickerSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

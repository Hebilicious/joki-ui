import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledRangeSlider from "./fixtures/ControlledRangeSlider.vue";
import { expectedBounds, sliderModel, type Pair, type ThumbIndex } from "./slider.model.ts";

interface SliderObservation {
  readonly values: Pair;
  readonly minThumbMax: number;
  readonly maxThumbMin: number;
  readonly dragging: boolean;
  readonly hiddenValue: string;
  readonly focusedThumb: ThumbIndex | null;
  readonly commitsOnEvent: number;
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function createSliderSut(readonly: boolean) {
  return createSut(sliderModel, {
    create: () => {
      const model = shallowRef<number[]>([25, 75]);
      let commitsOnEvent = 0;
      let pointerId = 1;
      let activePointerId = 0;

      const view = render(
        withProps(ControlledRangeSlider, () => ({
          readonly,
          modelValue: model.value,
          "onUpdate:modelValue": (next: number[]) => {
            model.value = next;
          },
          onValueCommit: () => {
            commitsOnEvent += 1;
          },
        })),
      );

      const thumbEl = (index: ThumbIndex) =>
        screen.getByRole("slider", { name: index === 0 ? "Minimum" : "Maximum" }) as HTMLInputElement;
      const trackEl = () => view.container.querySelector<HTMLElement>(".mbt-track")!;
      const rootEl = () => view.container.querySelector<HTMLElement>(".mbt-root")!;
      const hiddenEl = () => view.container.querySelector<HTMLInputElement>('input[type="hidden"]')!;
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });

      const dispatchKey = (key: string, shiftKey = false) => {
        commitsOnEvent = 0;
        const active = document.activeElement;
        if (!(active instanceof HTMLElement)) return;
        active.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true }));
      };

      const pointAt = (fraction: number) => {
        const rect = trackEl().getBoundingClientRect();
        return {
          clientX: rect.left + rect.width * fraction,
          clientY: rect.top + rect.height / 2,
        };
      };

      return {
        events: {
          FOCUS_THUMB: async ({ index }) => {
            commitsOnEvent = 0;
            thumbEl(index).focus();
            await nextTick();
          },
          ARROW_RIGHT: async () => {
            dispatchKey("ArrowRight");
          },
          ARROW_LEFT: async () => {
            dispatchKey("ArrowLeft");
          },
          SHIFT_ARROW_RIGHT: async () => {
            dispatchKey("ArrowRight", true);
          },
          PAGE_UP: async () => {
            dispatchKey("PageUp");
          },
          PAGE_DOWN: async () => {
            dispatchKey("PageDown");
          },
          HOME: async () => {
            dispatchKey("Home");
          },
          END: async () => {
            dispatchKey("End");
          },
          KEY_UP: async () => {
            commitsOnEvent = 0;
            const active = document.activeElement;
            if (active instanceof HTMLElement) {
              active.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
            }
          },
          LEAVE: async () => {
            commitsOnEvent = 0;
            outsideEl().focus();
            await nextTick();
          },
          PRESS_TRACK: async ({ fraction }) => {
            commitsOnEvent = 0;
            const { clientX, clientY } = pointAt(fraction);
            activePointerId = ++pointerId;
            trackEl().dispatchEvent(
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
            const { clientX, clientY } = pointAt(fraction);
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
          POINTER_UP: async () => {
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
          POINTER_CANCEL: async () => {
            commitsOnEvent = 0;
            document.dispatchEvent(
              new PointerEvent("pointercancel", {
                pointerId: activePointerId,
                pointerType: "mouse",
                isPrimary: true,
                bubbles: true,
              }),
            );
            await nextTick();
          },
          MODEL_SET: async ({ value }) => {
            commitsOnEvent = 0;
            model.value = [...value];
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): SliderObservation => {
          const minThumb = thumbEl(0);
          const maxThumb = thumbEl(1);
          const active = document.activeElement;
          const focusedThumb: ThumbIndex | null = active === minThumb ? 0 : active === maxThumb ? 1 : null;
          return {
            values: [Number(minThumb.getAttribute("aria-valuenow")), Number(maxThumb.getAttribute("aria-valuenow"))],
            minThumbMax: Number(minThumb.getAttribute("aria-valuemax")),
            maxThumbMin: Number(maxThumb.getAttribute("aria-valuemin")),
            dragging: rootEl().hasAttribute("data-dragging"),
            hiddenValue: hiddenEl().value,
            focusedThumb,
            commitsOnEvent,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): SliderObservation => ({
      values: snapshot.context.values,
      minThumbMax: expectedBounds(snapshot.context.values, 0).upper,
      maxThumbMin: expectedBounds(snapshot.context.values, 1).lower,
      dragging: snapshot.matches("dragging"),
      hiddenValue: `${snapshot.context.values[0]}/${snapshot.context.values[1]}`,
      focusedThumb: snapshot.context.focused,
      commitsOnEvent: snapshot.context.committedOnLastEvent ? 1 : 0,
    }),
  });
}

describe("JokiSlider model-based tests", () => {
  test("interactive range slider: covers keyboard stepping, batched commits, drag/cancel/key-while-dragging, min-gap clamping, and v-model updates", async () => {
    const { coverage } = await testPaths(sliderModel, {
      input: { readonly: false },
      samples: 1,
      events: {
        FOCUS_THUMB: [
          { case: "min", generate: fc.constant({ index: 0 as const }) },
          { case: "max", generate: fc.constant({ index: 1 as const }) },
        ],
        PRESS_TRACK: [{ case: "lower", generate: fc.constant({ fraction: 0.5 }) }],
        DRAG_MOVE: [{ case: "move-0", generate: fc.constant({ fraction: 0 }) }],
        MODEL_SET: [{ case: "25-100", generate: fc.constant({ value: [25, 100] as const }) }],
      },
      cover: {
        requirements: {
          "keyboard steps batch until keyup and focus switches thumbs": [
            ({ event }) => event.type === "FOCUS_THUMB" && event.index === 0,
            ({ event, snapshots }) =>
              event.type === "ARROW_RIGHT" && snapshots.at(-1)!.context.committedOnLastEvent === false,
            ({ event, snapshots }) =>
              event.type === "KEY_UP" && snapshots.at(-1)!.context.committedOnLastEvent === true,
            ({ event }) => event.type === "FOCUS_THUMB" && event.index === 1,
          ],
          "shift-arrow, page keys, Home/End, and blur commit": [
            ({ event }) => event.type === "SHIFT_ARROW_RIGHT",
            ({ event }) => event.type === "PAGE_UP",
            ({ event }) => event.type === "PAGE_DOWN",
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "ARROW_LEFT",
            ({ event }) => event.type === "LEAVE",
          ],
          "pointer track press from outside and focused, drag move, arrow while dragging, pointerup and pointercancel": [
            ({ event, snapshots }) => event.type === "PRESS_TRACK" && snapshots[0]!.matches("outside"),
            ({ event, snapshots }) => event.type === "ARROW_RIGHT" && snapshots[0]!.matches("dragging"),
            ({ event }) => event.type === "DRAG_MOVE",
            ({ event }) => event.type === "POINTER_UP",
            ({ event, snapshots }) => event.type === "PRESS_TRACK" && snapshots[0]!.matches("focused"),
            ({ event }) => event.type === "POINTER_CANCEL",
          ],
          "external v-model updates sync thumbs and hidden input": ({ event }) => event.type === "MODEL_SET",
        },
      },
      sut: createSliderSut(false),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of focus, keyboard steps, drags, cancels, key-during-drag, and external v-model updates match the model", async () => {
    const { coverage } = await propertyTest(sliderModel, {
      input: { readonly: false },
      seed: 2026,
      numRuns: 16,
      maxCommands: 12,
      events: {
        FOCUS_THUMB: { generate: fc.record({ index: fc.constantFrom<ThumbIndex>(0, 1) }), offModel: "unsendable" },
        ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" },
        SHIFT_ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        PAGE_UP: { generate: fc.constant({}), offModel: "unsendable" },
        PAGE_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        HOME: { generate: fc.constant({}), offModel: "unsendable" },
        END: { generate: fc.constant({}), offModel: "unsendable" },
        KEY_UP: { generate: fc.constant({}), offModel: "unsendable" },
        LEAVE: { generate: fc.constant({}), offModel: "unsendable" },
        PRESS_TRACK: { generate: fc.record({ fraction: fc.constantFrom(0.25, 0.5, 0.75) }), offModel: "unsendable" },
        DRAG_MOVE: { generate: fc.record({ fraction: fc.constantFrom(0, 0.5, 1) }), offModel: "unsendable" },
        POINTER_UP: { generate: fc.constant({}), offModel: "unsendable" },
        POINTER_CANCEL: { generate: fc.constant({}), offModel: "unsendable" },
        MODEL_SET: fc.record({
          value: fc.constantFrom<Pair>([25, 75], [0, 100], [50, 75]),
        }),
      },
      sut: createSliderSut(false),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

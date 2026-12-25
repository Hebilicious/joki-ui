import { cleanup, render, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { afterEach, describe, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { ScrollAreaType } from "../../src/index.js";
import ScrollAreaPlayground from "./fixtures/ScrollAreaPlayground.vue";
import { scrollAreaModel } from "./scroll-area.model.ts";

interface ScrollAreaObservation {
  readonly hovering: boolean;
  readonly scrollingX: boolean;
  readonly scrollingY: boolean;
  readonly draggingY: boolean;
  readonly visibleX: boolean;
  readonly visibleY: boolean;
}

const HIDE_DELAY_MS = 300;
const SCROLL_END_MS = 160;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

function createScrollAreaSut() {
  return createSut(scrollAreaModel, {
    create: async () => {
      const scrollbarType = shallowRef<ScrollAreaType>("hover");
      let scrollToggleY = false;
      let scrollToggleX = false;
      let dragPointerId = 20;

      const view = render(
        withProps(ScrollAreaPlayground, () => ({
          type: scrollbarType.value,
          scrollHideDelay: HIDE_DELAY_MS,
          showShort: false,
          showChat: false,
        })),
      );

      const galleryRoot = () => view.container.querySelector<HTMLElement>(".sa-gallery")!;
      const galleryViewport = () =>
        galleryRoot().querySelector<HTMLElement>('[aria-label="Gallery"]')!;
      const barY = () =>
        galleryRoot().querySelector<HTMLElement>('.sa-scrollbar[data-orientation="vertical"]')!;
      const barX = () =>
        galleryRoot().querySelector<HTMLElement>('.sa-scrollbar[data-orientation="horizontal"]')!;
      const thumbY = () => barY().querySelector<HTMLElement>(".sa-thumb")!;

      await waitFor(() => {
        if (
          !galleryRoot().hasAttribute("data-overflow-x") ||
          !galleryRoot().hasAttribute("data-overflow-y")
        ) {
          throw new Error("Waiting for 2D overflow measurement");
        }
      });

      const flushFrame = () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
      await flushFrame();

      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });

      return {
        events: {
          SET_TYPE: async ({ scrollbarType: next }: { readonly scrollbarType: ScrollAreaType }) => {
            scrollbarType.value = next;
          },
          HOVER_ENTER: async () => {
            galleryRoot().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
          },
          HOVER_LEAVE: async () => {
            galleryRoot().dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
          },
          SCROLL_Y: async () => {
            scrollToggleY = !scrollToggleY;
            galleryViewport().scrollTo({ top: scrollToggleY ? 80 : 40, behavior: "instant" });
            await flushFrame();
          },
          SCROLL_X: async () => {
            scrollToggleX = !scrollToggleX;
            galleryViewport().scrollTo({ left: scrollToggleX ? 80 : 40, behavior: "instant" });
            await flushFrame();
          },
          DRAG_START_Y: async () => {
            if (barY().getAttribute("data-state") !== "visible") return;
            dragPointerId += 1;
            const rect = thumbY().getBoundingClientRect();
            thumbY().dispatchEvent(
              new PointerEvent("pointerdown", {
                bubbles: true,
                cancelable: true,
                button: 0,
                buttons: 1,
                isPrimary: true,
                pointerId: dragPointerId,
                pointerType: "mouse",
                clientX: rect.left + rect.width / 2,
                clientY: rect.top + rect.height / 2,
              }),
            );
          },
          DRAG_END: async () => {
            document.dispatchEvent(
              new PointerEvent("pointerup", {
                bubbles: true,
                button: 0,
                pointerId: dragPointerId,
                pointerType: "mouse",
              }),
            );
          },
          ADVANCE_SCROLL_END: async () => {
            await vi.advanceTimersByTimeAsync(SCROLL_END_MS);
          },
          ADVANCE_HIDE_DELAY: async () => {
            await vi.advanceTimersByTimeAsync(HIDE_DELAY_MS + 10);
          },
        },
        settle: async () => {
          await Promise.resolve();
          await nextTick();
          await Promise.resolve();
          await nextTick();
        },
        read: (): ScrollAreaObservation => ({
          hovering: galleryRoot().hasAttribute("data-hovering"),
          scrollingX: barX().hasAttribute("data-scrolling"),
          scrollingY: barY().hasAttribute("data-scrolling"),
          draggingY: barY().hasAttribute("data-dragging"),
          visibleX: barX().getAttribute("data-state") === "visible",
          visibleY: barY().getAttribute("data-state") === "visible",
        }),
        dispose: async () => {
          view.unmount();
          cleanup();
          vi.useRealTimers();
          vi.unstubAllGlobals();
          vi.restoreAllMocks();
        },
      };
    },
    projectModel: (snapshot): ScrollAreaObservation => ({
      hovering: snapshot.context.hovering,
      scrollingX: snapshot.context.scrollingX,
      scrollingY: snapshot.context.scrollingY,
      draggingY: snapshot.context.dragging === "y",
      visibleX: snapshot.context.visX !== "hidden",
      visibleY: snapshot.context.visY !== "hidden",
    }),
  });
}

describe("JokiScrollArea model-based tests", () => {
  test("covers hover delay cancellation, drag-during-hover-leave, scroll-axis isolation, and mode switches", async () => {
    const { coverage } = await testPaths(scrollAreaModel, {
      serializeState: (snapshot) =>
        JSON.stringify({
          value: snapshot.value,
          ...snapshot.context,
        }),
      events: {
        SET_TYPE: [
          { case: "hover", generate: fc.constant({ scrollbarType: "hover" as const }) },
          { case: "scroll", generate: fc.constant({ scrollbarType: "scroll" as const }) },
          { case: "auto", generate: fc.constant({ scrollbarType: "auto" as const }) },
          { case: "always", generate: fc.constant({ scrollbarType: "always" as const }) },
        ],
      },
      cover: {
        requirements: {
          "hover shows scrollbars, leave starts hide delay, re-enter cancels hide, then delay hides": [
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "HOVER_LEAVE",
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "HOVER_LEAVE",
            ({ event }) => event.type === "ADVANCE_HIDE_DELAY",
          ],
          "dragging keeps vertical scrollbar visible after hover leave until drag ends and delay elapses": [
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "DRAG_START_Y",
            ({ event }) => event.type === "HOVER_LEAVE",
            ({ event }) => event.type === "DRAG_END",
            ({ event }) => event.type === "ADVANCE_HIDE_DELAY",
          ],
          "scroll mode shows only the scrolled axis and hides after scroll end plus hide delay": [
            ({ event }) => event.type === "SET_TYPE" && event.scrollbarType === "scroll",
            ({ event }) => event.type === "SCROLL_Y",
            ({ event }) => event.type === "ADVANCE_SCROLL_END",
            ({ event }) => event.type === "ADVANCE_HIDE_DELAY",
          ],
        },
      },
      sut: createScrollAreaSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of hover, scroll, drag, timers, and scrollbar type match the model", async () => {
    const { coverage } = await propertyTest(scrollAreaModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 12,
      events: {
        SET_TYPE: {
          generate: fc.record({
            scrollbarType: fc.constantFrom<ScrollAreaType>("hover", "scroll", "auto", "always"),
          }),
          offModel: "ignored",
        },
        HOVER_ENTER: { generate: fc.constant({}), offModel: "ignored" },
        HOVER_LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        SCROLL_Y: { generate: fc.constant({}), offModel: "ignored" },
        SCROLL_X: { generate: fc.constant({}), offModel: "ignored" },
        DRAG_START_Y: { generate: fc.constant({}), offModel: "ignored" },
        DRAG_END: { generate: fc.constant({}), offModel: "ignored" },
        ADVANCE_SCROLL_END: { generate: fc.constant({}), offModel: "ignored" },
        ADVANCE_HIDE_DELAY: { generate: fc.constant({}), offModel: "ignored" },
      },
      sut: createScrollAreaSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

import { cleanup, render, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import { carouselModel, MODEL_SLIDE_COUNT } from "./carousel.model.ts";
import CarouselPlayground from "./fixtures/CarouselPlayground.vue";

interface CarouselObservation {
  readonly disabled: boolean;
  readonly controlsHidden: boolean;
  readonly playbackState: string | null;
  readonly ariaLive: string | null;
  readonly activePage: number;
  readonly selectedIndicator: number;
  readonly canPrevious: boolean | null;
  readonly canNext: boolean | null;
}

const INTERVAL_MS = 1000;

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
});

function createCarouselSut() {
  return createSut(carouselModel, {
    create: async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
      const originalMatchMedia = window.matchMedia.bind(window);
      vi.spyOn(window, "matchMedia").mockImplementation((query: string) => {
        if (query === "(prefers-reduced-motion: reduce)") {
          return {
            matches: true,
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
          } as MediaQueryList;
        }
        return originalMatchMedia(query);
      });

      const loop = shallowRef(false);
      const disabled = shallowRef(false);

      const view = render(
        withProps(CarouselPlayground, () => ({
          slidesCount: MODEL_SLIDE_COUNT,
          interval: INTERVAL_MS,
          loop: loop.value,
          disabled: disabled.value,
        })),
      );

      const rootEl = () => view.container.querySelector<HTMLElement>(".carousel-root")!;
      const contentEl = () => view.container.querySelector<HTMLElement>(".carousel-content")!;
      const prevBtn = () => view.container.querySelector<HTMLButtonElement>(".carousel-previous")!;
      const nextBtn = () => view.container.querySelector<HTMLButtonElement>(".carousel-next")!;
      const toggleBtn = () => view.container.querySelector<HTMLButtonElement>(".carousel-play-toggle")!;
      const beforeBtn = () => view.container.querySelector<HTMLButtonElement>("button")!;
      const indicatorEl = (page: number) =>
        view.container.querySelectorAll<HTMLButtonElement>(".carousel-indicator")[page - 1]!;
      const activeSlideLink = () =>
        view.container.querySelector<HTMLElement>('.carousel-slide[data-state="active"] a');

      await waitFor(() => {
        if (view.container.querySelectorAll('.carousel-slide[data-in-view]').length === 0) {
          throw new Error("Waiting for carousel initial measurement");
        }
      });

      return {
        events: {
          NEXT: async () => {
            if (disabled.value) return;
            nextBtn().click();
          },
          PREVIOUS: async () => {
            if (disabled.value) return;
            prevBtn().click();
          },
          SELECT_INDICATOR: async ({ page }: { readonly page: number }) => {
            if (disabled.value) return;
            indicatorEl(page).click();
          },
          KEY_NEXT: async () => {
            if (disabled.value) return;
            const link = activeSlideLink();
            link?.focus();
            link?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
          },
          KEY_PREV: async () => {
            if (disabled.value) return;
            const link = activeSlideLink();
            link?.focus();
            link?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }));
          },
          TOGGLE_PLAY: async () => {
            if (disabled.value) return;
            toggleBtn().click();
          },
          HOVER_ENTER: async () => {
            rootEl().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
          },
          HOVER_LEAVE: async () => {
            rootEl().dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
          },
          FOCUS_IN_KEYBOARD: async () => {
            if (disabled.value) return;
            beforeBtn().focus();
            await userEvent.keyboard("{Tab}");
          },
          TICK: async () => {
            await vi.advanceTimersByTimeAsync(INTERVAL_MS);
          },
          TOGGLE_LOOP: async () => {
            loop.value = !loop.value;
          },
          TOGGLE_DISABLED: async () => {
            disabled.value = !disabled.value;
          },
        },
        settle: async () => {
          await Promise.resolve();
          await nextTick();
          await Promise.resolve();
          await nextTick();
        },
        read: (): CarouselObservation => {
          const root = rootEl();
          const isDisabled = root.hasAttribute("data-disabled");
          const slides = [...view.container.querySelectorAll<HTMLElement>(".carousel-slide")];
          const indicators = [...view.container.querySelectorAll<HTMLElement>(".carousel-indicator")];
          const activeIndex = slides.findIndex((slide) => slide.getAttribute("data-state") === "active");
          const selectedIndex = indicators.findIndex((ind) => ind.getAttribute("aria-selected") === "true");
          return {
            disabled: isDisabled,
            controlsHidden:
              prevBtn().hasAttribute("hidden") && nextBtn().hasAttribute("hidden"),
            playbackState: root.getAttribute("data-state"),
            ariaLive: contentEl().getAttribute("aria-live"),
            activePage: activeIndex + 1,
            selectedIndicator: selectedIndex + 1,
            canPrevious: isDisabled ? null : prevBtn().getAttribute("aria-disabled") !== "true",
            canNext: isDisabled ? null : nextBtn().getAttribute("aria-disabled") !== "true",
          };
        },
        dispose: async () => {
          view.unmount();
          cleanup();
          vi.useRealTimers();
          vi.restoreAllMocks();
        },
      };
    },
    projectModel: (snapshot): CarouselObservation => {
      const { page, loop, playing, hovered, disabled } = snapshot.context;
      const playbackState = !playing ? "idle" : !disabled && hovered ? "paused" : "playing";
      return {
        disabled,
        controlsHidden: disabled,
        playbackState,
        ariaLive: disabled ? null : playing ? "off" : "polite",
        activePage: page,
        selectedIndicator: page,
        canPrevious: disabled ? null : loop || page > 1,
        canNext: disabled ? null : loop || page < MODEL_SLIDE_COUNT,
      };
    },
  });
}

describe("JokiCarousel model-based tests", () => {
  test("covers autoplay, hover pause/resume, keyboard focus stop, loop wrapping, and disable/re-enable", async () => {
    const { coverage } = await testPaths(carouselModel, {
      serializeState: (snapshot) =>
        JSON.stringify({
          value: snapshot.value,
          page: snapshot.context.page,
          loop: snapshot.context.loop,
          playing: snapshot.context.playing,
          hovered: snapshot.context.hovered,
          disabled: snapshot.context.disabled,
        }),
      cover: {
        requirements: {
          "autoplay ticks forward, pauses on hover, resumes on leave, and stops on keyboard focus": [
            ({ event }) => event.type === "TOGGLE_PLAY",
            ({ event }) => event.type === "TICK",
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "TICK",
            ({ event }) => event.type === "HOVER_LEAVE",
            ({ event }) => event.type === "TICK",
            ({ event }) => event.type === "FOCUS_IN_KEYBOARD",
          ],
          "loop wraps from first slide to last and back to first": [
            ({ event }) => event.type === "TOGGLE_LOOP",
            ({ event }) => event.type === "PREVIOUS",
            ({ event }) => event.type === "NEXT",
          ],
          "disable suspends playing and re-enabling resumes ticking": [
            ({ event }) => event.type === "TOGGLE_PLAY",
            ({ event }) => event.type === "TOGGLE_DISABLED",
            ({ event }) => event.type === "TICK",
            ({ event }) => event.type === "TOGGLE_DISABLED",
            ({ event }) => event.type === "TICK",
          ],
        },
      },
      sut: createCarouselSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of navigation, indicators, keyboard, hover, focus, autoplay, loop, and disabled match the model", async () => {
    const { coverage } = await propertyTest(carouselModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 12,
      events: {
        NEXT: { generate: fc.constant({}), offModel: "ignored" },
        PREVIOUS: { generate: fc.constant({}), offModel: "ignored" },
        SELECT_INDICATOR: {
          generate: fc.record({ page: fc.integer({ min: 1, max: MODEL_SLIDE_COUNT }) }),
          offModel: "ignored",
        },
        KEY_NEXT: { generate: fc.constant({}), offModel: "ignored" },
        KEY_PREV: { generate: fc.constant({}), offModel: "ignored" },
        TOGGLE_PLAY: { generate: fc.constant({}), offModel: "ignored" },
        HOVER_ENTER: { generate: fc.constant({}), offModel: "ignored" },
        HOVER_LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        FOCUS_IN_KEYBOARD: { generate: fc.constant({}), offModel: "ignored" },
        TICK: { generate: fc.constant({}), offModel: "ignored" },
        TOGGLE_LOOP: { generate: fc.constant({}), offModel: "ignored" },
        TOGGLE_DISABLED: { generate: fc.constant({}), offModel: "ignored" },
      },
      sut: createCarouselSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

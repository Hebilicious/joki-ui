import { cleanup, render, screen } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import { createToaster } from "../../src/index.ts";
import ToastFixture from "./fixtures/ToastFixture.vue";
import { toastModel } from "./toast.model.ts";

interface ToastObservation {
  readonly hasRegionRole: boolean;
  readonly visibleTitles: readonly string[];
  readonly countVar: string;
  readonly expanded: boolean;
  readonly focusedTitle: string | null;
}

function swipeFrontToast(el: HTMLElement): void {
  const box = el.getBoundingClientRect();
  const x = box.left + 4;
  const y = box.top + 4;
  const fire = (target: EventTarget, type: string, clientX: number, clientY: number, timeStamp: number) => {
    const event = new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      isPrimary: true,
      clientX,
      clientY,
    });
    Object.defineProperty(event, "timeStamp", { value: timeStamp });
    target.dispatchEvent(event);
  };
  fire(el, "pointerdown", x, y, 100);
  fire(window, "pointermove", x, y + 30, 130);
  fire(window, "pointermove", x, y + 80, 160);
  fire(window, "pointerup", x, y + 80, 180);
}

function titleOf(el: HTMLElement): string {
  return el.querySelector(".toast-title")?.textContent?.trim() ?? "";
}

function createToastSut() {
  return createSut(toastModel, {
    create: () => {
      vi.useFakeTimers();
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
      const toaster = createToaster({ duration: 1000 });
      const view = render(ToastFixture, { props: { toaster, maxVisible: 2 } });
      const before = screen.getByRole("button", { name: "Before" });
      before.focus();

      const regionEl = () => view.container.querySelector<HTMLElement>(".toast-region")!;
      const toastEls = () => [...regionEl().querySelectorAll<HTMLElement>("ol > li")];
      let serial = 0;

      return {
        events: {
          ADD_TOAST: async () => {
            if (toaster.toasts().length >= 2) return;
            toaster(`Toast ${++serial}`, { duration: 1000 });
            await nextTick();
          },
          HOVER_ENTER: async () => {
            regionEl().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
            await nextTick();
          },
          HOVER_LEAVE: async () => {
            regionEl().dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
            await nextTick();
          },
          F6: async () => {
            await userEvent.keyboard("{F6}");
            await nextTick();
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
            await nextTick();
          },
          HIDE_PAGE: async () => {
            Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
            document.dispatchEvent(new Event("visibilitychange"));
            await nextTick();
          },
          SHOW_PAGE: async () => {
            Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
            document.dispatchEvent(new Event("visibilitychange"));
            await nextTick();
          },
          SWIPE_DISMISS: async () => {
            const front = toastEls()[0];
            if (front) swipeFrontToast(front);
            await nextTick();
          },
          ADVANCE_HALF: async () => {
            vi.advanceTimersByTime(500);
            await nextTick();
          },
          ADVANCE_FULL: async () => {
            vi.advanceTimersByTime(1000);
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): ToastObservation => {
          const region = regionEl();
          const items = toastEls();
          const active = document.activeElement;
          const focusedEl = active instanceof HTMLElement ? items.find((item) => item.contains(active)) : undefined;
          return {
            hasRegionRole: region.getAttribute("role") === "region",
            visibleTitles: items.map(titleOf),
            countVar: region.style.getPropertyValue("--joki-toast-count"),
            expanded: region.hasAttribute("data-expanded"),
            focusedTitle: focusedEl ? titleOf(focusedEl) : null,
          };
        },
        dispose: () => {
          Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
          view.unmount();
          cleanup();
          vi.useRealTimers();
        },
      };
    },
    projectModel: (snapshot): ToastObservation => {
      const { toasts, hovered, focusedId } = snapshot.context;
      return {
        hasRegionRole: toasts.length > 0,
        visibleTitles: toasts.map((entry) => `Toast ${entry.id}`),
        countVar: String(toasts.length),
        expanded: hovered || focusedId !== null,
        focusedTitle: focusedId !== null ? `Toast ${focusedId}` : null,
      };
    },
  });
}

afterEach(() => {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
  vi.useRealTimers();
});

describe("JokiToastRegion model-based tests", () => {
  test("covers timer expiry, overlapping hover/focus/visibility pauses, F6 toggle, Escape on non-front toast, and swipe dismissal", async () => {
    const { coverage } = await testPaths(toastModel, {
      serializeState: (snapshot) => {
        const { toasts, hovered, focusedId, hidden } = snapshot.context;
        const focusedIndex = focusedId === null ? -1 : toasts.findIndex((entry) => entry.id === focusedId);
        return JSON.stringify({
          value: snapshot.value,
          remaining: toasts.map((entry) => entry.remainingMs),
          focusedIndex,
          hovered,
          hidden,
        });
      },
      cover: {
        requirements: {
          "hover pause preserves remaining time across half-duration ticks": [
            ({ event }) => event.type === "ADD_TOAST",
            ({ event }) => event.type === "ADVANCE_HALF",
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "ADVANCE_FULL",
            ({ event }) => event.type === "HOVER_LEAVE",
            ({ event }) => event.type === "ADVANCE_HALF",
          ],
          "hidden page pauses timer until visible again": [
            ({ event }) => event.type === "ADD_TOAST",
            ({ event }) => event.type === "HIDE_PAGE",
            ({ event }) => event.type === "ADVANCE_FULL",
            ({ event }) => event.type === "SHOW_PAGE",
            ({ event }) => event.type === "ADVANCE_FULL",
          ],
          "Escape closes the focused toast even after a newer toast arrives in front": [
            ({ event }) => event.type === "ADD_TOAST",
            ({ event }) => event.type === "F6",
            ({ event }) => event.type === "ADD_TOAST",
            ({ event }) => event.type === "ESCAPE",
          ],
          "swipe dismisses active toast": [
            ({ event }) => event.type === "ADD_TOAST",
            ({ event }) => event.type === "SWIPE_DISMISS",
          ],
        },
      },
      sut: createToastSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of add, hover, F6, Escape, visibilitychange, swipe, and timer ticks match the model", async () => {
    const { coverage } = await propertyTest(toastModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        ADD_TOAST: { generate: fc.constant({}), offModel: "ignored" },
        HOVER_ENTER: { generate: fc.constant({}), offModel: "ignored" },
        HOVER_LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        F6: { generate: fc.constant({}), offModel: "ignored" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        HIDE_PAGE: { generate: fc.constant({}), offModel: "ignored" },
        SHOW_PAGE: { generate: fc.constant({}), offModel: "ignored" },
        SWIPE_DISMISS: { generate: fc.constant({}), offModel: "ignored" },
        ADVANCE_HALF: { generate: fc.constant({}), offModel: "ignored" },
        ADVANCE_FULL: { generate: fc.constant({}), offModel: "ignored" },
      },
      sut: createToastSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

import { cleanup, render, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import { drawerModel } from "./drawer.model.ts";
import SheetDrawer from "./fixtures/SheetDrawer.vue";

interface DrawerObservation {
  readonly open: boolean;
  readonly modelOpen: boolean;
  readonly dataState: string | undefined;
  readonly dragging: boolean;
  readonly progress: string;
  readonly triggerExpanded: string | null;
  readonly focus: "inside" | "trigger" | "initial";
}

function backdropPoint(dialog: HTMLDialogElement): { x: number; y: number } {
  const box = dialog.getBoundingClientRect();
  return { x: Math.round(box.left + box.width / 2), y: Math.max(5, Math.round(box.top - 40)) };
}

function mockReducedMotion(): void {
  const original = window.matchMedia.bind(window);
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
      } satisfies MediaQueryList;
    }
    return original(query);
  });
}

function createTimedPointerEvent(type: string, init: PointerEventInit, timeStamp: number): PointerEvent {
  const event = new PointerEvent(type, init);
  Object.defineProperty(event, "timeStamp", { value: timeStamp });
  return event;
}

function swipeBottom(target: Element, distance: number, cancel = false): void {
  const rect = target.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const common = { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: "mouse", button: 0 };
  const now = performance.now();
  target.dispatchEvent(createTimedPointerEvent("pointerdown", { ...common, clientX: x, clientY: y }, now));
  target.dispatchEvent(createTimedPointerEvent("pointermove", { ...common, clientX: x, clientY: y + distance / 2 }, now + 16));
  target.dispatchEvent(createTimedPointerEvent("pointermove", { ...common, clientX: x, clientY: y + distance }, now + 32));
  target.dispatchEvent(
    createTimedPointerEvent(cancel ? "pointercancel" : "pointerup", { ...common, clientX: x, clientY: y + distance }, now + 90),
  );
}

function createDrawerSut(dismissible: boolean) {
  return createSut(drawerModel, {
    create: () => {
      mockReducedMotion();
      const open = shallowRef(false);
      const view = render(
        withProps(SheetDrawer, () => ({
          side: "bottom" as const,
          dismissible,
          open: open.value,
          "onUpdate:open": (next: boolean) => {
            open.value = next;
          },
        })),
      );

      const triggerEl = () => screen.getByRole("button", { name: "Open menu" });
      const dialogEl = () => view.container.querySelector<HTMLDialogElement>("dialog")!;
      const surfaceEl = () => within(dialogEl()).getByTestId("drag-surface");
      const closeEl = () => within(dialogEl()).getByRole("button", { name: "Close" });

      return {
        events: {
          TRIGGER_CLICK: async () => {
            await userEvent.click(triggerEl());
          },
          MODEL_OPEN: async () => {
            open.value = true;
            await nextTick();
          },
          MODEL_CLOSE: async () => {
            open.value = false;
            await nextTick();
          },
          CLOSE_BUTTON: async () => {
            await userEvent.click(closeEl());
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          PRESS_BACKDROP: () => {
            const point = backdropPoint(dialogEl());
            dialogEl().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: point.x, clientY: point.y }));
          },
          PRESS_INSIDE: () => {
            surfaceEl().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, isPrimary: true, pointerId: 2 }));
            surfaceEl().dispatchEvent(new PointerEvent("pointerup", { bubbles: true, isPrimary: true, pointerId: 2 }));
          },
          CLICK_BACKDROP: () => {
            const point = backdropPoint(dialogEl());
            dialogEl().dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: point.x, clientY: point.y }));
          },
          SWIPE_DISMISS: () => {
            swipeBottom(surfaceEl(), 200);
          },
          SWIPE_SHORT: () => {
            swipeBottom(surfaceEl(), 50);
          },
          SWIPE_CANCEL: () => {
            swipeBottom(surfaceEl(), 180, true);
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
          await waitFor(() => {
            if (dialogEl().open !== open.value) throw new Error("waiting for dialog sync");
          });
        },
        read: (): DrawerObservation => {
          const dialog = dialogEl();
          const trigger = triggerEl();
          const active = document.activeElement;
          return {
            open: dialog.open,
            modelOpen: open.value,
            dataState: dialog.dataset.state,
            dragging: dialog.hasAttribute("data-dragging"),
            progress: dialog.style.getPropertyValue("--joki-drawer-progress"),
            triggerExpanded: trigger.getAttribute("aria-expanded"),
            focus: dialog.contains(active) ? "inside" : active === trigger ? "trigger" : "initial",
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
          vi.restoreAllMocks();
        },
      };
    },
    projectModel: (snapshot): DrawerObservation => {
      const isOpen = snapshot.matches("open");
      return {
        open: isOpen,
        modelOpen: isOpen,
        dataState: isOpen ? "open" : "closed",
        dragging: false,
        progress: isOpen ? "1" : "0",
        triggerExpanded: isOpen ? "true" : "false",
        focus: isOpen ? "inside" : snapshot.context.closedFocus,
      };
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("JokiDrawer model-based tests", () => {
  test("covers open/close paths, swipe dismiss, short swipe spring-back, pointer cancel, backdrop press, and v-model", async () => {
    const { coverage } = await testPaths(drawerModel, {
      input: { dismissible: true },
      cover: {
        requirements: {
          "swipe past threshold dismisses": ({ event }) => event.type === "SWIPE_DISMISS",
          "short swipe springs back and keeps open": ({ event }) => event.type === "SWIPE_SHORT",
          "pointer cancel springs back and keeps open": ({ event }) => event.type === "SWIPE_CANCEL",
          "backdrop press then backdrop click dismisses": [
            ({ event }) => event.type === "PRESS_BACKDROP",
            ({ event }) => event.type === "CLICK_BACKDROP",
          ],
          "press inside cancels pending backdrop press": [
            ({ event }) => event.type === "PRESS_BACKDROP",
            ({ event }) => event.type === "PRESS_INSIDE",
          ],
          "controlled v-model open and close": [
            ({ event }) => event.type === "MODEL_OPEN",
            ({ event }) => event.type === "MODEL_CLOSE",
          ],
          "close button dismisses": ({ event }) => event.type === "CLOSE_BUTTON",
          "escape dismisses": ({ event }) => event.type === "ESCAPE",
        },
      },
      sut: createDrawerSut(true),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores unhandled events: backdrop click without prior backdrop press, and close/escape while closed", async () => {
    await testPaths(drawerModel, {
      input: { dismissible: true },
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        CLICK_BACKDROP: true,
        MODEL_CLOSE: true,
        ESCAPE: true,
      },
      sut: createDrawerSut(true),
    });
  });

  test("with dismissible false, swipe, Escape, and backdrop click keep the drawer open while Close and v-model close it", async () => {
    await testPaths(drawerModel, {
      input: { dismissible: false },
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        ESCAPE: true,
        CLICK_BACKDROP: true,
      },
      sut: createDrawerSut(false),
    });
  });

  test("random interleavings of swipe, pointer, keyboard, and controlled v-model events match the model", async () => {
    const { coverage } = await propertyTest(drawerModel, {
      input: { dismissible: true },
      seed: 2026,
      numRuns: 12,
      maxCommands: 10,
      events: {
        TRIGGER_CLICK: { generate: fc.constant({}), offModel: "unsendable" },
        MODEL_OPEN: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_CLOSE: { generate: fc.constant({}), offModel: "ignored" },
        CLOSE_BUTTON: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        PRESS_BACKDROP: { generate: fc.constant({}), offModel: "ignored" },
        PRESS_INSIDE: { generate: fc.constant({}), offModel: "unsendable" },
        CLICK_BACKDROP: { generate: fc.constant({}), offModel: "ignored" },
        SWIPE_DISMISS: { generate: fc.constant({}), offModel: "unsendable" },
        SWIPE_SHORT: { generate: fc.constant({}), offModel: "unsendable" },
        SWIPE_CANCEL: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createDrawerSut(true),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

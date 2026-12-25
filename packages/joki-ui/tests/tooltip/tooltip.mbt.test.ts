import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledTooltip from "./fixtures/ControlledTooltip.vue";
import { tooltipModel } from "./tooltip.model.ts";

interface TooltipObservation {
  readonly open: boolean;
  readonly modelOpen: boolean;
  readonly dataState: string | null;
  readonly focus: "initial" | "trigger" | "elsewhere";
  readonly focusInTooltip: boolean;
}

function pointerEvent(type: string, pointerType = "mouse"): PointerEvent {
  return new PointerEvent(type, {
    bubbles: type !== "pointerenter" && type !== "pointerleave",
    pointerType,
    clientX: 0,
    clientY: 0,
  });
}

function createTooltipSut() {
  return createSut(tooltipModel, {
    create: () => {
      const open = shallowRef(false);
      const view = render(
        withProps(ControlledTooltip, () => ({
          open: open.value,
          openDelay: 0,
          closeDelay: 0,
          focusDelay: 0,
          closeOnPress: true,
          warmGroup: null,
          "onUpdate:open": (next: boolean) => {
            open.value = next;
          },
        })),
      );

      const triggerEl = () => screen.getByRole("button", { name: "Copy" });
      const elsewhereEl = () => screen.getByRole("button", { name: "Elsewhere" });
      const tooltipEl = () => view.container.querySelector<HTMLElement>('[role="tooltip"]')!;

      return {
        events: {
          HOVER_ENTER: async () => {
            triggerEl().dispatchEvent(pointerEvent("pointerenter", "mouse"));
          },
          HOVER_LEAVE: async () => {
            triggerEl().dispatchEvent(pointerEvent("pointerleave", "mouse"));
          },
          TOUCH_ENTER: async () => {
            triggerEl().dispatchEvent(pointerEvent("pointerenter", "touch"));
          },
          TRIGGER_FOCUS: async () => {
            triggerEl().focus();
          },
          TRIGGER_BLUR: async () => {
            elsewhereEl().focus();
          },
          POINTER_PRESS: async () => {
            const trigger = triggerEl();
            trigger.dispatchEvent(pointerEvent("pointerdown", "mouse"));
            trigger.focus();
            trigger.dispatchEvent(pointerEvent("pointerup", "mouse"));
            trigger.click();
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          MODEL_OPEN: async () => {
            open.value = true;
            await nextTick();
          },
          MODEL_CLOSE: async () => {
            open.value = false;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): TooltipObservation => {
          const trigger = triggerEl();
          const elsewhere = elsewhereEl();
          const tip = tooltipEl();
          const active = document.activeElement;
          const focus =
            active === trigger ? "trigger" : active === elsewhere ? "elsewhere" : "initial";
          return {
            open: !tip.hidden && tip.matches(":popover-open"),
            modelOpen: open.value,
            dataState: tip.getAttribute("data-state"),
            focus,
            focusInTooltip: active !== null && tip.contains(active),
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): TooltipObservation => {
      const isOpen = !snapshot.matches("closed");
      return {
        open: isOpen,
        modelOpen: isOpen,
        dataState: isOpen ? "open" : "closed",
        focus: snapshot.context.focus,
        focusInTooltip: false,
      };
    },
  });
}

describe("JokiTooltip model-based tests", () => {
  test("covers hover, focus, blur, pointer press suppression, touch filtering, Escape, and controlled v-model:open", async () => {
    const { coverage } = await testPaths(tooltipModel, {
      cover: {
        requirements: {
          "hover opens without moving focus and leave closes": [
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "HOVER_LEAVE",
          ],
          "focus opens, Escape closes leaving focus on trigger, blur resets": [
            ({ event }) => event.type === "TRIGGER_FOCUS",
            ({ event }) => event.type === "ESCAPE",
            ({ event }) => event.type === "TRIGGER_BLUR",
          ],
          "pointer press closes hover tooltip and suppresses hover until pointer leaves": [
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "POINTER_PRESS",
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "HOVER_LEAVE",
            ({ event }) => event.type === "HOVER_ENTER",
          ],
          "controlled open ignores pointer leave and closes on model close": [
            ({ event }) => event.type === "MODEL_OPEN",
            ({ event }) => event.type === "HOVER_LEAVE",
            ({ event }) => event.type === "MODEL_CLOSE",
          ],
          "touch enter never opens tooltip": ({ event }) => event.type === "TOUCH_ENTER",
        },
      },
      sut: createTooltipSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores Escape and controlled close while closed", async () => {
    await testPaths(tooltipModel, {
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        ESCAPE: true,
        MODEL_CLOSE: true,
      },
      sut: createTooltipSut(),
    });
  });

  test("random interleavings of hover, touch, focus, press, Escape, and controlled v-model match the model", async () => {
    const { coverage } = await propertyTest(tooltipModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 12,
      events: {
        HOVER_ENTER: { generate: fc.constant({}), offModel: "ignored" },
        HOVER_LEAVE: fc.constant({}),
        TOUCH_ENTER: fc.constant({}),
        TRIGGER_FOCUS: { generate: fc.constant({}), offModel: "ignored" },
        TRIGGER_BLUR: fc.constant({}),
        POINTER_PRESS: fc.constant({}),
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_OPEN: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_CLOSE: { generate: fc.constant({}), offModel: "ignored" },
      },
      sut: createTooltipSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

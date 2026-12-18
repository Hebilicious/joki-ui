import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledPopover from "./fixtures/ControlledPopover.vue";
import { popoverModel } from "./popover.model.ts";

interface PopoverObservation {
  readonly open: boolean;
  readonly modelOpen: boolean;
  readonly expanded: string | null;
  readonly focus: "inside" | "trigger" | "elsewhere" | "initial";
}

function createPopoverSut() {
  return createSut(popoverModel, {
    create: () => {
      const open = shallowRef(false);
      const view = render(
        withProps(ControlledPopover, () => ({
          open: open.value,
          "onUpdate:open": (next: boolean) => {
            open.value = next;
          },
        })),
      );

      const triggerEl = () => screen.getByRole("button", { name: "Details" });
      const elsewhereEl = () => screen.getByRole("button", { name: "Elsewhere" });
      const copyEl = () => screen.getByRole("button", { name: "Copy link" });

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
          MODEL_OPEN_THEN_CLOSE_SYNC: async () => {
            open.value = true;
            open.value = false;
            await nextTick();
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          CLICK_INSIDE: async () => {
            await userEvent.click(copyEl());
          },
          CLICK_ELSEWHERE: async () => {
            await userEvent.click(elsewhereEl());
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): PopoverObservation => {
          const trigger = triggerEl();
          const elsewhere = elsewhereEl();
          const panel = screen.queryByRole("dialog", { name: "Details" });
          const active = document.activeElement;
          const focus =
            panel !== null && panel.contains(active)
              ? "inside"
              : active === trigger
                ? "trigger"
                : active === elsewhere
                  ? "elsewhere"
                  : "initial";
          return {
            open: panel !== null,
            modelOpen: open.value,
            expanded: trigger.getAttribute("aria-expanded"),
            focus,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): PopoverObservation => {
      const isOpen = snapshot.matches("open");
      return {
        open: isOpen,
        modelOpen: isOpen,
        expanded: isOpen ? "true" : "false",
        focus: snapshot.context.focus,
      };
    },
  });
}

describe("JokiPopover model-based tests", () => {
  test("covers trigger toggle, controlled v-model, sync open-then-close cancellation, inside clicks, Escape, and outside press", async () => {
    const { coverage } = await testPaths(popoverModel, {
      cover: {
        requirements: {
          "open via trigger, click inside leaves open, Escape closes and returns focus": [
            ({ event }) => event.type === "TRIGGER_CLICK",
            ({ event }) => event.type === "CLICK_INSIDE",
            ({ event }) => event.type === "ESCAPE",
          ],
          "open via controlled v-model, close via controlled v-model": [
            ({ event }) => event.type === "MODEL_OPEN",
            ({ event }) => event.type === "MODEL_CLOSE",
          ],
          "outside click closes and keeps focus on Elsewhere": [
            ({ event }) => event.type === "TRIGGER_CLICK",
            ({ event }) => event.type === "CLICK_ELSEWHERE",
          ],
          "trigger click toggles closed": [
            ({ event, snapshots }) => event.type === "TRIGGER_CLICK" && snapshots[0]!.matches("closed"),
            ({ event, snapshots }) => event.type === "TRIGGER_CLICK" && snapshots[0]!.matches("open"),
          ],
          "sync open then close cancels pending focus before render": ({ event }) =>
            event.type === "MODEL_OPEN_THEN_CLOSE_SYNC",
        },
      },
      sut: createPopoverSut(),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores Escape and controlled close while closed", async () => {
    await testPaths(popoverModel, {
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        ESCAPE: true,
        MODEL_CLOSE: true,
      },
      sut: createPopoverSut(),
    });
  });

  test("random interleavings of trigger clicks, controlled v-model, Escape, and outside clicks match the model", async () => {
    const { coverage } = await propertyTest(popoverModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        TRIGGER_CLICK: fc.constant({}),
        MODEL_OPEN: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_CLOSE: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_OPEN_THEN_CLOSE_SYNC: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        CLICK_INSIDE: { generate: fc.constant({}), offModel: "unsendable" },
        CLICK_ELSEWHERE: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createPopoverSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

import { cleanup, render, screen, within, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import { dialogModel } from "./dialog.model.ts";
import ProfileDialog from "./fixtures/ProfileDialog.vue";

/** A point on the backdrop, outside the dialog's box, in viewport coordinates. */
const BACKDROP = { x: 5, y: 5 };

interface DialogObservation {
  readonly open: boolean;
  readonly modelOpen: boolean;
  readonly dataState: string | undefined;
  readonly triggerExpanded: string | null;
  readonly focus: "inside" | "trigger" | "initial";
}

function createDialogSut(dismissible: boolean) {
  return createSut(dialogModel, {
    create: () => {
      const open = shallowRef(false);
      const view = render(
        withProps(ProfileDialog, () => ({
          dismissible,
          open: open.value,
          "onUpdate:open": (next: boolean) => {
            open.value = next;
          },
        })),
      );

      const triggerEl = () => screen.getByRole("button", { name: "Edit profile" });
      const dialogEl = () => view.container.querySelector<HTMLDialogElement>("dialog")!;
      const fieldEl = () => within(dialogEl()).getByRole<HTMLInputElement>("textbox", { name: "Display name" });
      const cancelEl = () => within(dialogEl()).getByRole("button", { name: "Cancel" });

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
            await userEvent.click(cancelEl());
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          SCRIPT_CLOSE: async () => {
            const dialog = dialogEl();
            if (!dialog.open) return;
            const closed = new Promise<void>((resolve) =>
              dialog.addEventListener("close", () => resolve(), { once: true }),
            );
            dialog.close();
            await closed;
            await nextTick();
          },
          PRESS_BACKDROP: () => {
            dialogEl().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: BACKDROP.x, clientY: BACKDROP.y }));
          },
          PRESS_INSIDE: () => {
            fieldEl().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
          },
          CLICK_BACKDROP: () => {
            dialogEl().dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: BACKDROP.x, clientY: BACKDROP.y }));
          },
          CLICK_INSIDE: () => {
            fieldEl().dispatchEvent(new MouseEvent("click", { bubbles: true }));
          },
          DRAG_INSIDE_TO_BACKDROP: async () => {
            await userEvent.pointer([
              { target: fieldEl(), keys: "[MouseLeft>]" },
              { coords: BACKDROP, keys: "[/MouseLeft]" },
            ]);
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): DialogObservation => {
          const dialog = dialogEl();
          const trigger = triggerEl();
          const active = document.activeElement;
          return {
            open: dialog.open,
            modelOpen: open.value,
            dataState: dialog.dataset.state,
            triggerExpanded: trigger.getAttribute("aria-expanded"),
            focus: dialog.contains(active) ? "inside" : active === trigger ? "trigger" : "initial",
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): DialogObservation => {
      const isOpen = snapshot.matches("open");
      return {
        open: isOpen,
        modelOpen: isOpen,
        dataState: isOpen ? "open" : "closed",
        triggerExpanded: isOpen ? "true" : "false",
        focus: isOpen ? "inside" : snapshot.context.closedFocus,
      };
    },
  });
}

describe("JokiDialog model-based tests", () => {
  test("covers open/close paths, backdrop press interleavings, drag-to-backdrop, and controlled v-model", async () => {
    const { coverage } = await testPaths(dialogModel, {
      input: { dismissible: true },
      cover: {
        requirements: {
          "backdrop press then backdrop click dismisses": [
            ({ event }) => event.type === "PRESS_BACKDROP",
            ({ event }) => event.type === "CLICK_BACKDROP",
          ],
          "press inside cancels a pending backdrop press": [
            ({ event }) => event.type === "PRESS_BACKDROP",
            ({ event }) => event.type === "PRESS_INSIDE",
          ],
          "drag from inside to backdrop leaves dialog open": ({ event }) => event.type === "DRAG_INSIDE_TO_BACKDROP",
          "closing during a backdrop press forgets it before reopening": [
            ({ event }) => event.type === "PRESS_BACKDROP",
            ({ event }) => event.type === "ESCAPE",
            ({ event }) => event.type === "TRIGGER_CLICK",
          ],
          "controlled v-model open and close": [
            ({ event }) => event.type === "MODEL_OPEN",
            ({ event }) => event.type === "MODEL_CLOSE",
          ],
          "script close syncs v-model": ({ event }) => event.type === "SCRIPT_CLOSE",
          "close button dismisses": ({ event }) => event.type === "CLOSE_BUTTON",
          "click inside cancels pending backdrop press": [
            ({ event }) => event.type === "PRESS_BACKDROP",
            ({ event }) => event.type === "CLICK_INSIDE",
          ],
        },
      },
      sut: createDialogSut(true),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores unhandled events: backdrop click without prior backdrop press, and close/escape while closed", async () => {
    await testPaths(dialogModel, {
      input: { dismissible: true },
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        CLICK_BACKDROP: true,
        MODEL_CLOSE: true,
        ESCAPE: true,
      },
      sut: createDialogSut(true),
    });
  });

  test("with dismissible false, ignores Escape and backdrop clicks while Close button and v-model still close it", async () => {
    await testPaths(dialogModel, {
      input: { dismissible: false },
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        ESCAPE: true,
        CLICK_BACKDROP: true,
      },
      sut: createDialogSut(false),
    });
  });

  test("random interleavings of pointer, keyboard, and controlled v-model events match the model", async () => {
    const { coverage } = await propertyTest(dialogModel, {
      input: { dismissible: true },
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        TRIGGER_CLICK: { generate: fc.constant({}), offModel: "unsendable" },
        MODEL_OPEN: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_CLOSE: { generate: fc.constant({}), offModel: "ignored" },
        CLOSE_BUTTON: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        SCRIPT_CLOSE: { generate: fc.constant({}), offModel: "ignored" },
        PRESS_BACKDROP: { generate: fc.constant({}), offModel: "ignored" },
        PRESS_INSIDE: { generate: fc.constant({}), offModel: "unsendable" },
        CLICK_BACKDROP: { generate: fc.constant({}), offModel: "ignored" },
        CLICK_INSIDE: { generate: fc.constant({}), offModel: "unsendable" },
        DRAG_INSIDE_TO_BACKDROP: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createDialogSut(true),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

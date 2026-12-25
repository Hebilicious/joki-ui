import { cleanup, render, screen, within, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import { alertDialogModel } from "./alert-dialog.model.ts";
import DeleteAlertDialog from "./fixtures/DeleteAlertDialog.vue";

const BACKDROP = { x: 5, y: 5 };

interface AlertDialogObservation {
  readonly open: boolean;
  readonly modal: boolean;
  readonly role: string | null;
  readonly ariaModal: string | null;
  readonly modelOpen: boolean;
  readonly dataState: string | undefined;
  readonly triggerExpanded: string | null;
  readonly focus: "cancel" | "inside" | "trigger" | "initial";
}

function createAlertDialogSut(dismissible: boolean) {
  return createSut(alertDialogModel, {
    create: () => {
      const open = shallowRef(false);
      const view = render(
        withProps(DeleteAlertDialog, () => ({
          dismissible,
          open: open.value,
          "onUpdate:open": (next: boolean) => {
            open.value = next;
          },
        })),
      );

      const triggerEl = () => screen.getByRole("button", { name: "Delete project" });
      const dialogEl = () => view.container.querySelector<HTMLDialogElement>("dialog")!;
      const fieldEl = () => within(dialogEl()).getByRole<HTMLInputElement>("textbox", { name: "Confirm name" });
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
            dialogEl().dispatchEvent(
              new PointerEvent("pointerdown", { bubbles: true, clientX: BACKDROP.x, clientY: BACKDROP.y }),
            );
          },
          CLICK_BACKDROP: () => {
            dialogEl().dispatchEvent(
              new MouseEvent("click", { bubbles: true, clientX: BACKDROP.x, clientY: BACKDROP.y }),
            );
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
        read: (): AlertDialogObservation => {
          const dialog = dialogEl();
          const trigger = triggerEl();
          const active = document.activeElement;
          const focus = dialog.open
            ? active === cancelEl()
              ? "cancel"
              : dialog.contains(active)
                ? "inside"
                : "initial"
            : active === trigger
              ? "trigger"
              : "initial";
          return {
            open: dialog.open,
            modal: dialog.matches(":modal"),
            role: dialog.getAttribute("role"),
            ariaModal: dialog.getAttribute("aria-modal"),
            modelOpen: open.value,
            dataState: dialog.dataset.state,
            triggerExpanded: trigger.getAttribute("aria-expanded"),
            focus,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): AlertDialogObservation => {
      const isOpen = snapshot.matches("open");
      return {
        open: isOpen,
        modal: isOpen,
        role: "alertdialog",
        ariaModal: "true",
        modelOpen: isOpen,
        dataState: isOpen ? "open" : "closed",
        triggerExpanded: isOpen ? "true" : "false",
        focus: isOpen
          ? snapshot.matches({ open: "focusedCancel" })
            ? "cancel"
            : "inside"
          : snapshot.context.closedFocus,
      };
    },
  });
}

describe("JokiAlertDialog model-based tests", () => {
  test("covers open/close paths, first-Close initial focus, ignored backdrop presses, and controlled v-model", async () => {
    const { coverage } = await testPaths(alertDialogModel, {
      input: { dismissible: true },
      cover: {
        requirements: {
          "backdrop press then backdrop click never dismisses": [
            ({ event }) => event.type === "PRESS_BACKDROP",
            ({ event }) => event.type === "CLICK_BACKDROP",
          ],
          "drag from inside to backdrop leaves alert dialog open": ({ event }) =>
            event.type === "DRAG_INSIDE_TO_BACKDROP",
          "escape closes after ignored backdrop press": [
            ({ event }) => event.type === "PRESS_BACKDROP",
            ({ event }) => event.type === "CLICK_BACKDROP",
            ({ event }) => event.type === "ESCAPE",
          ],
          "controlled v-model open and close": [
            ({ event }) => event.type === "MODEL_OPEN",
            ({ event }) => event.type === "MODEL_CLOSE",
          ],
          "script close syncs v-model": ({ event }) => event.type === "SCRIPT_CLOSE",
          "close button dismisses": ({ event }) => event.type === "CLOSE_BUTTON",
        },
      },
      sut: createAlertDialogSut(true),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores unhandled events while closed", async () => {
    await testPaths(alertDialogModel, {
      input: { dismissible: true },
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        MODEL_CLOSE: true,
        ESCAPE: true,
        CLICK_BACKDROP: true,
      },
      sut: createAlertDialogSut(true),
    });
  });

  test("with dismissible false, ignores Escape while Close button and v-model still close it", async () => {
    await testPaths(alertDialogModel, {
      input: { dismissible: false },
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      checkUnhandled: {
        ESCAPE: true,
      },
      sut: createAlertDialogSut(false),
    });
  });

  test("random interleavings of pointer, keyboard, and controlled v-model events match the model", async () => {
    const { coverage } = await propertyTest(alertDialogModel, {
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
        CLICK_BACKDROP: { generate: fc.constant({}), offModel: "ignored" },
        DRAG_INSIDE_TO_BACKDROP: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createAlertDialogSut(true),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

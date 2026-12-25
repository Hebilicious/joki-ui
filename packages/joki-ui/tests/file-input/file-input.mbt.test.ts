import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import MbtFileInput from "./fixtures/MbtFileInput.vue";
import { fileInputModel } from "./file-input.model.ts";

interface FileInputObservation {
  readonly files: readonly string[];
  readonly disabled: boolean;
  readonly dragging: "none" | "accept" | "reject";
  readonly rootDragging: boolean;
  readonly submittedNames: readonly string[];
}

function makeFile(name: string): File {
  const type = name.endsWith(".png") ? "image/png" : name.endsWith(".pdf") ? "application/pdf" : "text/plain";
  const size = name.startsWith("big") ? 500 : 10;
  return new File(["x".repeat(size)], name, { type });
}

function makeTransfer(names: readonly string[]): DataTransfer {
  const data = new DataTransfer();
  for (const name of names) data.items.add(makeFile(name));
  return data;
}

function fireDrag(target: Element, type: string, dataTransfer: DataTransfer): void {
  target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer }));
}

function createFileInputSut() {
  return createSut(fileInputModel, {
    create: () => {
      const multiple = shallowRef(true);
      const disabled = shallowRef(false);
      let activeDrag: DataTransfer | null = null;

      const view = render(
        withProps(MbtFileInput, () => ({
          multiple: multiple.value,
          maxFiles: 2,
          disabled: disabled.value,
        })),
      );

      const root = () => screen.getByTestId("mbt-root");
      const zone = () => screen.getByTestId("mbt-zone");
      const form = () => view.container.querySelector("form")!;
      const listItems = () => screen.queryAllByRole("listitem");

      return {
        events: {
          DROP_VALID: async ({ name }) => {
            const data = makeTransfer([name]);
            fireDrag(zone(), "dragenter", data);
            fireDrag(zone(), "dragover", data);
            fireDrag(zone(), "drop", data);
            activeDrag = null;
          },
          DROP_INVALID: async () => {
            const data = makeTransfer(["c.txt", "big.png"]);
            fireDrag(zone(), "dragenter", data);
            fireDrag(zone(), "dragover", data);
            fireDrag(zone(), "drop", data);
            activeDrag = null;
          },
          DRAG_ENTER_VALID: async () => {
            if (activeDrag !== null) {
              fireDrag(zone(), "dragleave", activeDrag);
            }
            activeDrag = makeTransfer(["a.png"]);
            fireDrag(zone(), "dragenter", activeDrag);
          },
          DRAG_ENTER_INVALID: async () => {
            if (activeDrag !== null) {
              fireDrag(zone(), "dragleave", activeDrag);
            }
            activeDrag = makeTransfer(["c.txt"]);
            fireDrag(zone(), "dragenter", activeDrag);
          },
          DRAG_LEAVE: async () => {
            if (activeDrag !== null) {
              fireDrag(zone(), "dragleave", activeDrag);
              activeDrag = null;
            }
          },
          REMOVE_FIRST_CLICK: async () => {
            const first = listItems()[0];
            const removeBtn = first?.querySelector("button");
            if (removeBtn !== null && removeBtn !== undefined && !removeBtn.disabled) {
              await userEvent.click(removeBtn);
            }
          },
          REMOVE_FIRST_KEY: async () => {
            const first = listItems()[0];
            if (first !== undefined && !disabled.value) {
              first.focus();
              await userEvent.keyboard("{Delete}");
            }
          },
          SET_DISABLED: async ({ value }) => {
            disabled.value = value;
            await nextTick();
          },
          SET_MULTIPLE: async ({ value }) => {
            multiple.value = value;
            await nextTick();
          },
          FORM_RESET: async () => {
            form().reset();
            await waitFor(() => expect(listItems()).toHaveLength(0));
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): FileInputObservation => {
          const z = zone();
          const dragging = z.hasAttribute("data-drag-reject")
            ? "reject"
            : z.hasAttribute("data-drag-accept")
              ? "accept"
              : "none";
          const submitted = [...new FormData(form()).getAll("uploads")]
            .filter((entry): entry is File => entry instanceof File && entry.name.length > 0)
            .map((file) => file.name);
          return {
            files: listItems().map((el) => el.textContent?.replace("×", "").trim() ?? ""),
            disabled: screen.getByRole<HTMLButtonElement>("button", { name: "Browse" }).disabled,
            dragging,
            rootDragging: root().hasAttribute("data-dragging"),
            submittedNames: submitted,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): FileInputObservation => {
      const { files, disabled, dragging } = snapshot.context;
      return {
        files,
        disabled,
        dragging,
        rootDragging: dragging !== "none",
        submittedNames: disabled ? [] : files,
      };
    },
  });
}

describe("JokiFileInput model-based tests", () => {
  test("covers drops, drag states, removals, disabled guards, single/multiple switching, and form reset", async () => {
    const { coverage } = await testPaths(fileInputModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.context.files.length,
          snapshot.context.multiple,
          snapshot.context.disabled,
          snapshot.context.dragging,
        ]),
      events: {
        DROP_VALID: [
          { case: "png", generate: fc.constant({ name: "a.png" }) },
          { case: "pdf", generate: fc.constant({ name: "b.pdf" }) },
        ],
        DROP_INVALID: [{ case: "invalid", generate: fc.constant({}) }],
        DRAG_ENTER_VALID: [{ case: "enter-valid", generate: fc.constant({}) }],
        DRAG_ENTER_INVALID: [{ case: "enter-invalid", generate: fc.constant({}) }],
        DRAG_LEAVE: [{ case: "leave", generate: fc.constant({}) }],
        REMOVE_FIRST_CLICK: [{ case: "remove-click", generate: fc.constant({}) }],
        REMOVE_FIRST_KEY: [{ case: "remove-key", generate: fc.constant({}) }],
        SET_DISABLED: [
          { case: "disable", generate: fc.constant({ value: true }) },
          { case: "enable", generate: fc.constant({ value: false }) },
        ],
        SET_MULTIPLE: [
          { case: "single", generate: fc.constant({ value: false }) },
          { case: "multi", generate: fc.constant({ value: true }) },
        ],
        FORM_RESET: [{ case: "reset", generate: fc.constant({}) }],
      },
      cover: {
        requirements: {
          "drop valid files, remove by click and key, and reset form": [
            ({ event }) => event.type === "DROP_VALID",
            ({ event }) => event.type === "REMOVE_FIRST_CLICK",
            ({ event }) => event.type === "REMOVE_FIRST_KEY",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "drag enter/leave accept and reject states cleared by disabling": [
            ({ event }) => event.type === "DRAG_ENTER_VALID",
            ({ event }) => event.type === "DRAG_ENTER_INVALID",
            ({ event }) => event.type === "DRAG_LEAVE",
            ({ event }) => event.type === "SET_DISABLED" && event.value,
          ],
          "invalid drop and single-mode replacement": [
            ({ event }) => event.type === "DROP_INVALID",
            ({ event }) => event.type === "SET_MULTIPLE" && !event.value,
          ],
        },
      },
      sut: createFileInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random drop, drag, removal, disable, multiple, and form-reset sequences hold invariants", async () => {
    const { coverage } = await propertyTest(fileInputModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        DROP_VALID: fc.constantFrom({ name: "a.png" }, { name: "b.pdf" }, { name: "c.png" }),
        DROP_INVALID: fc.constant({}),
        DRAG_ENTER_VALID: fc.constant({}),
        DRAG_ENTER_INVALID: fc.constant({}),
        DRAG_LEAVE: fc.constant({}),
        REMOVE_FIRST_CLICK: fc.constant({}),
        REMOVE_FIRST_KEY: fc.constant({}),
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        SET_MULTIPLE: fc.record({ value: fc.boolean() }),
        FORM_RESET: fc.constant({}),
      },
      sut: createFileInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

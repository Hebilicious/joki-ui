import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import MbtFileInput from "./fixtures/MbtFileInput.vue";
import { MBT_ACCEPT, MBT_MAX_FILES, MBT_MAX_SIZE, fileInputModel } from "./file-input.model.ts";

interface FileInputObservation {
  readonly files: readonly string[];
  readonly disabled: boolean;
  readonly dragStatus: "none" | "accept" | "reject";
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
          accept: MBT_ACCEPT,
          multiple: multiple.value,
          maxFiles: MBT_MAX_FILES,
          maxSize: MBT_MAX_SIZE,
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
            if (activeDrag !== null) fireDrag(zone(), "dragleave", activeDrag);
            activeDrag = makeTransfer(["a.png"]);
            fireDrag(zone(), "dragenter", activeDrag);
          },
          DRAG_ENTER_INVALID: async () => {
            if (activeDrag !== null) fireDrag(zone(), "dragleave", activeDrag);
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
          const dragStatus = z.hasAttribute("data-drag-reject")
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
            dragStatus,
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
      const { files, disabled, dragStatus } = snapshot.context;
      return {
        files,
        disabled,
        dragStatus,
        rootDragging: dragStatus !== "none",
        submittedNames: disabled ? [] : files,
      };
    },
  });
}

describe("JokiFileInput model-based tests", () => {
  test("covers idle/dragging transitions, disable-while-dragging, removals, single replacement, and uncontrolled form reset", async () => {
    const { coverage } = await testPaths(fileInputModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.value,
          snapshot.context.files,
          snapshot.context.multiple,
          snapshot.context.disabled,
          snapshot.context.dragStatus,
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
          "disabling while dragging clears drag state back to idle": [
            ({ event, snapshot, snapshots }) =>
              event.type === "SET_DISABLED" &&
              event.value &&
              snapshots[0]?.value === "dragging" &&
              snapshot.value === "idle",
          ],
          "drop while dragging commits valid file and exits dragging": [
            ({ event, snapshot, snapshots }) =>
              event.type === "DROP_VALID" &&
              snapshots[0]?.value === "dragging" &&
              snapshot.value === "idle" &&
              snapshot.context.files.length > (snapshots[0]?.context.files.length ?? 0),
          ],
          "single mode replaces an existing file on valid drop": [
            ({ event, snapshot, snapshots }) => {
              const prev = snapshots[0];
              return (
                event.type === "DROP_VALID" &&
                prev !== undefined &&
                !prev.context.multiple &&
                prev.context.files.length === 1 &&
                snapshot.context.files.length === 1 &&
                snapshot.context.files[0] !== prev.context.files[0]
              );
            },
          ],
          "removing by button and Delete key drops the first file": [
            ({ event, snapshot, snapshots }) =>
              event.type === "REMOVE_FIRST_CLICK" &&
              snapshots[0] !== undefined &&
              snapshot.context.files.length === snapshots[0].context.files.length - 1,
            ({ event, snapshot, snapshots }) =>
              event.type === "REMOVE_FIRST_KEY" &&
              snapshots[0] !== undefined &&
              snapshot.context.files.length === snapshots[0].context.files.length - 1,
          ],
          "form reset clears non-empty uncontrolled file list": [
            ({ event, snapshot, snapshots }) =>
              event.type === "FORM_RESET" &&
              (snapshots[0]?.context.files.length ?? 0) > 0 &&
              snapshot.context.files.length === 0,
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

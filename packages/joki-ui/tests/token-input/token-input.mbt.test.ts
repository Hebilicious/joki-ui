import { cleanup, render, screen, waitFor } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import type { SnapshotFrom } from "xstate";
import { createTokenInputController, type TokenDeletion } from "../../src/index.js";
import { toLabel, toText } from "../../src/token/index.js";
import { tokensOf, valueLength } from "../../src/token-input/token-input-model.js";
import TokenInputMbtFixture from "./fixtures/TokenInputMbtFixture.vue";
import {
  createTokenInputModel,
  TOKEN_INPUT_MODEL_FILE_A,
  TOKEN_INPUT_MODEL_FILE_B,
} from "./token-input.model.ts";

interface Observation {
  readonly formCodecText: string;
  readonly chipLabels: readonly string[];
  readonly editorState: "empty" | "filled";
  readonly selectedChipCount: number;
  readonly caretInsideHost: boolean;
  readonly leakedAnchor: boolean;
}

function projectModel(snapshot: SnapshotFrom<ReturnType<typeof createTokenInputModel>>): Observation {
  const { value, armedIndex } = snapshot.context;
  return {
    formCodecText: toText(value),
    chipLabels: tokensOf(value).map((token) => `${token.label} ×`),
    editorState: valueLength(value) === 0 ? "empty" : "filled",
    selectedChipCount: armedIndex !== null ? 1 : 0,
    caretInsideHost: false,
    leakedAnchor: false,
  };
}

function createTokenInputSut(options: { readonly policy: TokenDeletion; readonly controlled: boolean }) {
  const model = createTokenInputModel(options.policy);
  return {
    model,
    sut: createSut(model, {
      create: () => {
        const controller = createTokenInputController();
        let readonlyState = false;
        const view = render(TokenInputMbtFixture, {
          props: {
            controlled: options.controlled,
            tokenDeletion: options.policy,
            readonly: readonlyState,
            controller,
          },
        });
        const editorEl = () => screen.getByRole<HTMLElement>("textbox", { name: "Prompt" });
        const formEl = () => document.getElementById("mbt-form") as HTMLFormElement;
        editorEl().focus();

        return {
          events: {
            INSERT_TEXT: async ({ text }) => {
              const el = editorEl();
              if (document.activeElement !== el) el.focus();
              if (!readonlyState && valueLength(controller.getValue()) < 6) {
                await userEvent.keyboard(text);
              }
            },
            INSERT_TOKEN: async () => {
              const el = editorEl();
              if (document.activeElement !== el) el.focus();
              if (!readonlyState && tokensOf(controller.getValue()).length < 2) {
                controller.insert(TOKEN_INPUT_MODEL_FILE_A);
              }
            },
            PASTE_TOKEN: async () => {
              const el = editorEl();
              if (document.activeElement !== el) el.focus();
              if (!readonlyState && tokensOf(controller.getValue()).length < 2) {
                const transfer = new DataTransfer();
                transfer.setData("text/plain", toText([TOKEN_INPUT_MODEL_FILE_B]));
                el.dispatchEvent(
                  new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }),
                );
              }
            },
            BACKSPACE: async () => {
              const el = editorEl();
              if (document.activeElement !== el) el.focus();
              await userEvent.keyboard("{Backspace}");
            },
            DELETE_FWD: async () => {
              const el = editorEl();
              if (document.activeElement !== el) el.focus();
              await userEvent.keyboard("{Delete}");
            },
            ARROW_LEFT: async () => {
              const el = editorEl();
              if (document.activeElement !== el) el.focus();
              await userEvent.keyboard("{ArrowLeft}");
            },
            ARROW_RIGHT: async () => {
              const el = editorEl();
              if (document.activeElement !== el) el.focus();
              await userEvent.keyboard("{ArrowRight}");
            },
            CLICK_REMOVE_FIRST: async () => {
              const firstRemove = document.querySelector<HTMLElement>("[data-joki-token-remove]");
              if (firstRemove !== null) {
                await userEvent.click(firstRemove);
              }
            },
            UNDO: async () => {
              if (!readonlyState) controller.undo();
            },
            REDO: async () => {
              if (!readonlyState) controller.redo();
            },
            FORM_RESET: async () => {
              formEl().reset();
              await waitFor(() => {
                expect(editorEl().getAttribute("data-state")).toBe("empty");
                expect(String(new FormData(formEl()).get("prompt") ?? "")).toBe("");
              });
            },
            TOGGLE_READONLY: async () => {
              readonlyState = !readonlyState;
              await view.rerender({
                controlled: options.controlled,
                tokenDeletion: options.policy,
                readonly: readonlyState,
                controller,
              });
            },
          },
          settle: async () => {
            await nextTick();
            await nextTick();
          },
          read: (): Observation => {
            const el = editorEl();
            const codecText = String(new FormData(formEl()).get("prompt") ?? "");
            const chips = [...document.querySelectorAll<HTMLElement>("[data-joki-token]")];
            const selectedChips = chips.filter((chip) => chip.getAttribute("data-state") === "selected");
            const sel = document.getSelection();
            const anchorEl =
              sel?.anchorNode instanceof Element ? sel.anchorNode : sel?.anchorNode?.parentElement ?? null;
            const caretInsideHost =
              sel !== null &&
              sel.isCollapsed &&
              anchorEl !== null &&
              el.contains(anchorEl) &&
              anchorEl.closest("[data-joki-token-host]") !== null;
            const leakedAnchor =
              codecText.includes("\u200b") ||
              controller.getText().includes("\u200b") ||
              toLabel(controller.getValue()).includes("\u200b");
            return {
              formCodecText: codecText,
              chipLabels: chips.map((chip) => chip.textContent?.trim() ?? ""),
              editorState: el.getAttribute("data-state") === "empty" ? "empty" : "filled",
              selectedChipCount: selectedChips.length,
              caretInsideHost,
              leakedAnchor,
            };
          },
          dispose: () => {
            view.unmount();
            cleanup();
          },
        };
      },
      projectModel,
    }),
  };
}

const MBT_EVENTS = {
  INSERT_TEXT: { generate: fc.record({ text: fc.constantFrom<"a" | "b">("a", "b") }), offModel: "ignored" as const },
  INSERT_TOKEN: { generate: fc.constant({}), offModel: "ignored" as const },
  PASTE_TOKEN: { generate: fc.constant({}), offModel: "ignored" as const },
  BACKSPACE: { generate: fc.constant({}), offModel: "ignored" as const },
  DELETE_FWD: { generate: fc.constant({}), offModel: "ignored" as const },
  ARROW_LEFT: { generate: fc.constant({}), offModel: "ignored" as const },
  ARROW_RIGHT: { generate: fc.constant({}), offModel: "ignored" as const },
  CLICK_REMOVE_FIRST: { generate: fc.constant({}), offModel: "ignored" as const },
  UNDO: { generate: fc.constant({}), offModel: "ignored" as const },
  REDO: { generate: fc.constant({}), offModel: "ignored" as const },
  FORM_RESET: { generate: fc.constant({}), offModel: "ignored" as const },
  TOGGLE_READONLY: { generate: fc.constant({}), offModel: "ignored" as const },
};

describe("JokiTokenInput model-based tests", () => {
  test("uncontrolled whole-deletion sequences preserve FormData, chips, data-state, caret, and zero anchors", async () => {
    const { model, sut } = createTokenInputSut({ policy: "whole", controlled: false });
    const { coverage } = await propertyTest(model, {
      sut,
      events: MBT_EVENTS,
      numRuns: 12,
      maxCommands: 10,
      seed: 10901,
    });
    assertTestCoverage(coverage, { sutComparisons: 1 });
  });

  test("controlled select-deletion sequences arm, disarm, remove, undo/redo, and reset consistently", async () => {
    const { model, sut } = createTokenInputSut({ policy: "select", controlled: true });
    const { coverage } = await propertyTest(model, {
      sut,
      events: MBT_EVENTS,
      numRuns: 10,
      maxCommands: 10,
      seed: 10902,
    });
    assertTestCoverage(coverage, { sutComparisons: 1 });
  });

  test("uncontrolled revert-deletion sequences revert tokens into text and keep DOM invariants", async () => {
    const { model, sut } = createTokenInputSut({ policy: "revert", controlled: false });
    const { coverage } = await propertyTest(model, {
      sut,
      events: MBT_EVENTS,
      numRuns: 8,
      maxCommands: 8,
      seed: 10903,
    });
    assertTestCoverage(coverage, { sutComparisons: 1 });
  });
});

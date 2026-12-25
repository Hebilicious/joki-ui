import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { TextareaSubmitOn } from "../../src/textarea/use-joki-textarea.js";
import ControlledTextarea from "./fixtures/ControlledTextarea.vue";
import { textareaModel, type ParentMode } from "./textarea.model.ts";

interface TextareaObservation {
  readonly model: string;
  readonly domValue: string;
  readonly dataFilled: boolean;
  readonly submits: number;
}

function createTextareaSut() {
  return createSut(textareaModel, {
    create: () => {
      const model = shallowRef("");
      const mode = shallowRef<ParentMode>("accept");
      const submitOn = shallowRef<TextareaSubmitOn>("none");
      const disabled = shallowRef(false);
      let composing = false;

      const view = render(
        withProps(ControlledTextarea, () => ({
          modelValue: model.value,
          modelModifiers: mode.value === "trim" ? { trim: true } : undefined,
          submitOn: submitOn.value,
          disabled: disabled.value,
          "onUpdate:modelValue": (next: string) => {
            if (mode.value === "reject") return;
            if (mode.value === "uppercase") {
              model.value = next.toUpperCase();
              return;
            }
            if (mode.value === "trim") {
              model.value = next.trim();
              return;
            }
            model.value = next;
          },
        })),
      );

      const control = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
      const form = () => view.container.querySelector("form")!;

      return {
        events: {
          TYPE_APPEND: async ({ text }) => {
            const el = control();
            if (el.disabled || composing) return;
            el.focus();
            el.setSelectionRange(el.value.length, el.value.length);
            await userEvent.keyboard(text);
          },
          COMPOSITION_START: async () => {
            const el = control();
            if (el.disabled) return;
            el.focus();
            composing = true;
            el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
          },
          COMPOSITION_UPDATE: async ({ text }) => {
            const el = control();
            if (el.disabled || !composing) return;
            el.value = `${el.value}${text}`;
            el.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: text }));
          },
          COMPOSITION_END: async () => {
            const el = control();
            if (!composing) return;
            composing = false;
            el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: el.value }));
          },
          PRESS_ENTER: async ({ shift, mod, composing: composingKey }) => {
            const el = control();
            if (el.disabled) return;
            el.focus();
            el.setSelectionRange(el.value.length, el.value.length);
            if (composing || composingKey) {
              el.dispatchEvent(
                new KeyboardEvent("keydown", {
                  key: "Enter",
                  bubbles: true,
                  cancelable: true,
                  isComposing: true,
                }),
              );
              return;
            }
            if (mod && shift) {
              await userEvent.keyboard("{Control>}{Shift>}{Enter}{/Shift}{/Control}");
            } else if (mod) {
              await userEvent.keyboard("{Control>}{Enter}{/Control}");
            } else if (shift) {
              await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
            } else {
              await userEvent.keyboard("{Enter}");
            }
          },
          MODEL_SET: async ({ value }) => {
            model.value = value;
            await nextTick();
          },
          SET_MODE: async ({ mode: nextMode }) => {
            mode.value = nextMode;
            await nextTick();
          },
          SET_SUBMIT_ON: async ({ submitOn: nextSubmitOn }) => {
            submitOn.value = nextSubmitOn;
            await nextTick();
          },
          SET_DISABLED: async ({ value }) => {
            disabled.value = value;
            await nextTick();
          },
          FORM_RESET: async () => {
            composing = false;
            const expectedModel = mode.value === "reject" ? model.value : "";
            form().reset();
            await waitFor(() => {
              expect(model.value).toBe(expectedModel);
              expect(control().value).toBe(expectedModel);
            });
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): TextareaObservation => {
          const el = control();
          return {
            model: model.value,
            domValue: el.value,
            dataFilled: el.hasAttribute("data-filled"),
            submits: Number(screen.getByTestId("submits").textContent),
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): TextareaObservation => ({
      model: snapshot.context.model,
      domValue: snapshot.context.domValue,
      dataFilled: snapshot.context.model.length > 0,
      submits: snapshot.context.submits,
    }),
  });
}

describe("JokiTextarea model-based tests", () => {
  test("covers controlled accept/reject/uppercase/trim, IME composition, submit shortcuts, and reset interleavings", async () => {
    const { coverage } = await testPaths(textareaModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.context.model.length > 0,
          snapshot.context.domValue !== snapshot.context.model,
          snapshot.context.mode,
          snapshot.context.submitOn,
          snapshot.context.disabled,
          snapshot.context.composing,
        ]),
      events: {
        TYPE_APPEND: [
          { case: "word", generate: fc.constant({ text: "hi" }) },
          { case: "trailing-space", generate: fc.constant({ text: " " }) },
        ],
        COMPOSITION_START: [{ case: "start", generate: fc.constant({}) }],
        COMPOSITION_UPDATE: [{ case: "kana", generate: fc.constant({ text: "ka" }) }],
        COMPOSITION_END: [{ case: "end", generate: fc.constant({}) }],
        PRESS_ENTER: [
          { case: "plain", generate: fc.constant({}) },
          { case: "shift", generate: fc.constant({ shift: true }) },
          { case: "mod", generate: fc.constant({ mod: true }) },
          { case: "composing", generate: fc.constant({ composing: true }) },
        ],
        MODEL_SET: [
          { case: "empty", generate: fc.constant({ value: "" }) },
          { case: "code", generate: fc.constant({ value: "from-code" }) },
        ],
        SET_MODE: [
          { case: "accept", generate: fc.constant({ mode: "accept" as const }) },
          { case: "reject", generate: fc.constant({ mode: "reject" as const }) },
          { case: "uppercase", generate: fc.constant({ mode: "uppercase" as const }) },
          { case: "trim", generate: fc.constant({ mode: "trim" as const }) },
        ],
        SET_SUBMIT_ON: [
          { case: "none", generate: fc.constant({ submitOn: "none" as const }) },
          { case: "enter", generate: fc.constant({ submitOn: "enter" as const }) },
          { case: "mod+enter", generate: fc.constant({ submitOn: "mod+enter" as const }) },
        ],
        SET_DISABLED: [
          { case: "disable", generate: fc.constant({ value: true }) },
          { case: "enable", generate: fc.constant({ value: false }) },
        ],
      },
      cover: {
        requirements: {
          "trim keeps trailing space in DOM while model stays trimmed, then reset clears": [
            ({ event }) => event.type === "SET_MODE" && event.mode === "trim",
            ({ event }) => event.type === "TYPE_APPEND" && event.text === "hi",
            ({ event }) => event.type === "TYPE_APPEND" && event.text === " ",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "parent transform and external model write during IME composition wait until compositionend": [
            ({ event }) => event.type === "SET_MODE" && event.mode === "uppercase",
            ({ event }) => event.type === "COMPOSITION_START",
            ({ event }) => event.type === "COMPOSITION_UPDATE",
            ({ event }) => event.type === "MODEL_SET" && event.value === "from-code",
            ({ event }) => event.type === "COMPOSITION_END",
          ],
          "reject restores DOM after input, compositionend, and form reset": [
            ({ event }) => event.type === "MODEL_SET" && event.value === "from-code",
            ({ event }) => event.type === "SET_MODE" && event.mode === "reject",
            ({ event }) => event.type === "TYPE_APPEND" && event.text === "hi",
            ({ event }) => event.type === "COMPOSITION_START",
            ({ event }) => event.type === "COMPOSITION_UPDATE",
            ({ event }) => event.type === "COMPOSITION_END",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "composing Enter never submits under enter shortcut": [
            ({ event }) => event.type === "SET_SUBMIT_ON" && event.submitOn === "enter",
            ({ event }) => event.type === "PRESS_ENTER" && Boolean(event.composing),
          ],
        },
      },
      sut: createTextareaSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of typing, composition, v-model modes, submit shortcuts, and form reset match the model", async () => {
    const { coverage } = await propertyTest(textareaModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        TYPE_APPEND: fc.constantFrom({ text: "a" }, { text: " " }),
        COMPOSITION_START: fc.constant({}),
        COMPOSITION_UPDATE: fc.constant({ text: "n" }),
        COMPOSITION_END: fc.constant({}),
        PRESS_ENTER: fc.constantFrom({}, { shift: true }, { mod: true }, { composing: true }),
        MODEL_SET: fc.constantFrom({ value: "" }, { value: "note" }),
        SET_MODE: fc.constantFrom(
          { mode: "accept" as const },
          { mode: "reject" as const },
          { mode: "uppercase" as const },
          { mode: "trim" as const },
        ),
        SET_SUBMIT_ON: fc.constantFrom(
          { submitOn: "none" as const },
          { submitOn: "enter" as const },
          { submitOn: "mod+enter" as const },
        ),
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        FORM_RESET: fc.constant({}),
      },
      sut: createTextareaSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

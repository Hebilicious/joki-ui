import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledInputGroup from "./fixtures/ControlledInputGroup.vue";
import { inputModel } from "./input.model.ts";

interface InputObservation {
  readonly value: string;
  readonly modelValue: string;
  readonly inputFilled: boolean;
  readonly groupFilled: boolean;
  readonly clearVisible: boolean;
  readonly focused: boolean;
  readonly formSubmitsValue: string | null;
}

function createInputSut() {
  return createSut(inputModel, {
    create: () => {
      const model = shallowRef("");
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);
      const resetOverride = shallowRef<string | undefined>(undefined);

      const view = render(
        withProps(ControlledInputGroup, () => ({
          modelValue: model.value,
          defaultValue: "init",
          disabled: disabled.value,
          readonly: readonly.value,
          onFormReset: () => {
            if (resetOverride.value !== undefined) {
              model.value = resetOverride.value;
            }
          },
          "onUpdate:modelValue": (next: string) => {
            model.value = next;
          },
        })),
      );

      const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Site" });
      const group = () => screen.getByTestId("mbt-group");
      const prefix = () => screen.getByTestId("mbt-prefix");
      const clearButton = () => screen.queryByRole("button", { name: "Clear site" });
      const form = () => view.container.querySelector("form")!;

      return {
        events: {
          TYPE: async ({ text }) => {
            const el = input();
            if (el.disabled) {
              el.focus();
              expect(document.activeElement).not.toBe(el);
              return;
            }
            await userEvent.type(el, text);
          },
          CLICK_ADORNMENT: async () => {
            await userEvent.click(prefix());
          },
          CLICK_CLEAR: async () => {
            const button = clearButton();
            if (button !== null) await userEvent.click(button);
          },
          PRESS_ESCAPE: async () => {
            const el = input();
            if (el.disabled) {
              el.focus();
              expect(document.activeElement).not.toBe(el);
              return;
            }
            el.focus();
            await userEvent.keyboard("{Escape}");
          },
          MODEL_SET: async ({ value }) => {
            model.value = value;
            await nextTick();
          },
          IME_EXTERNAL_MODEL: async ({ externalValue }) => {
            const el = input();
            const composed = `${el.value}x`;
            el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, composed);
            el.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: "x" }));
            await nextTick();
            model.value = externalValue;
            await nextTick();
            expect(el.value).toBe(composed);
            el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "x" }));
            await nextTick();
          },
          SET_DISABLED: async ({ value }) => {
            disabled.value = value;
            await nextTick();
          },
          SET_READONLY: async ({ value }) => {
            readonly.value = value;
            await nextTick();
          },
          FORM_RESET: async () => {
            resetOverride.value = undefined;
            form().reset();
            await waitFor(() => expect(model.value).toBe("init"));
            await nextTick();
          },
          FORM_RESET_OVERRIDE: async () => {
            const target = model.value === "custom" ? "alt" : "custom";
            resetOverride.value = target;
            form().reset();
            await waitFor(() => expect(input().value).toBe(target));
            resetOverride.value = undefined;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): InputObservation => {
          const el = input();
          const data = new FormData(form());
          const entry = data.get("site");
          return {
            value: el.value,
            modelValue: model.value,
            inputFilled: el.hasAttribute("data-filled"),
            groupFilled: group().hasAttribute("data-filled"),
            clearVisible: clearButton() !== null,
            focused: document.activeElement === el,
            formSubmitsValue: typeof entry === "string" ? entry : null,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): InputObservation => {
      const { value, disabled, readonly, focused } = snapshot.context;
      const filled = value !== "";
      return {
        value,
        modelValue: value,
        inputFilled: filled,
        groupFilled: filled,
        clearVisible: filled && !disabled && !readonly,
        focused,
        formSubmitsValue: disabled ? null : value,
      };
    },
  });
}

describe("JokiInput model-based tests", () => {
  test("covers typing, adornment focus, clear button, Escape clear, IME deferred model sync, reset overrides, and disabled/readonly guards", async () => {
    const { coverage } = await testPaths(inputModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.context.value !== "",
          snapshot.context.disabled,
          snapshot.context.readonly,
          snapshot.context.focused,
        ]),
      events: {
        TYPE: [{ case: "type-a", generate: fc.constant({ text: "a" }) }],
        MODEL_SET: [
          { case: "filled", generate: fc.constant({ value: "joki" }) },
          { case: "empty", generate: fc.constant({ value: "" }) },
        ],
        IME_EXTERNAL_MODEL: [{ case: "draft", generate: fc.constant({ externalValue: "draft" }) }],
        SET_DISABLED: [
          { case: "disable", generate: fc.constant({ value: true }) },
          { case: "enable", generate: fc.constant({ value: false }) },
        ],
        SET_READONLY: [
          { case: "readonly", generate: fc.constant({ value: true }) },
          { case: "editable", generate: fc.constant({ value: false }) },
        ],
      },
      cover: {
        requirements: {
          "type, clear via button, and reset to defaultValue": [
            ({ event }) => event.type === "TYPE",
            ({ event }) => event.type === "CLICK_CLEAR",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "model update, adornment focus, and Escape clear": [
            ({ event }) => event.type === "MODEL_SET" && event.value !== "",
            ({ event }) => event.type === "CLICK_ADORNMENT",
            ({ event }) => event.type === "PRESS_ESCAPE",
          ],
          "IME external model deferral and @reset override reconcile": [
            ({ event }) => event.type === "IME_EXTERNAL_MODEL",
            ({ event }) => event.type === "FORM_RESET_OVERRIDE",
          ],
          "disabled and readonly block edits while hiding clear button": [
            ({ event }) => event.type === "SET_READONLY" && event.value,
            ({ event }) => event.type === "TYPE",
            ({ event }) => event.type === "SET_DISABLED" && event.value,
          ],
        },
      },
      sut: createInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of typing, focus forwarding, clear, Escape, IME, v-model, disabled/readonly, and resets match the model", async () => {
    const { coverage } = await propertyTest(inputModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        TYPE: fc.constantFrom({ text: "a" }, { text: "b" }),
        CLICK_ADORNMENT: fc.constant({}),
        CLICK_CLEAR: fc.constant({}),
        PRESS_ESCAPE: fc.constant({}),
        MODEL_SET: fc.constantFrom({ value: "" }, { value: "joki" }),
        IME_EXTERNAL_MODEL: fc.constant({ externalValue: "draft" }),
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        SET_READONLY: fc.record({ value: fc.boolean() }),
        FORM_RESET: fc.constant({}),
        FORM_RESET_OVERRIDE: fc.constant({}),
      },
      sut: createInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

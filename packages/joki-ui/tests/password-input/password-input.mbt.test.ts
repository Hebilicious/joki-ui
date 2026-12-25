import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledPasswordInput from "./fixtures/ControlledPasswordInput.vue";
import { passwordInputModel } from "./password-input.model.ts";

interface PasswordInputObservation {
  readonly value: string;
  readonly modelValue: string;
  readonly visible: boolean;
  readonly inputType: string;
  readonly ariaPressed: string | null;
  readonly dataState: string | null;
  readonly filled: boolean;
  readonly focusTarget: "none" | "input" | "toggle";
}

function createPasswordInputSut() {
  return createSut(passwordInputModel, {
    create: () => {
      const model = shallowRef("");
      const visible = shallowRef(false);
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);

      const view = render(
        withProps(ControlledPasswordInput, () => ({
          modelValue: model.value,
          defaultValue: "init",
          visible: visible.value,
          disabled: disabled.value,
          readonly: readonly.value,
          "onUpdate:modelValue": (next: string) => {
            model.value = next;
          },
          "onUpdate:visible": (next: boolean) => {
            visible.value = next;
          },
        })),
      );

      const control = () => screen.getByTestId<HTMLInputElement>("mbt-control");
      const root = () => screen.getByTestId("mbt-root");
      const prefix = () => screen.getByTestId("mbt-prefix");
      const toggle = () => screen.getByTestId<HTMLButtonElement>("mbt-toggle");

      return {
        events: {
          TYPE: async ({ text }) => {
            const el = control();
            if (el.disabled) {
              el.focus();
              expect(document.activeElement).not.toBe(el);
              return;
            }
            el.focus();
            el.setSelectionRange(el.value.length, el.value.length);
            await userEvent.keyboard(text);
          },
          CLICK_CONTAINER: async () => {
            await userEvent.click(prefix());
          },
          CLICK_TOGGLE_POINTER: async () => {
            const button = toggle();
            if (button.disabled) {
              button.click();
              return;
            }
            await userEvent.click(button);
          },
          PRESS_TOGGLE_SPACE: async () => {
            const button = toggle();
            if (button.disabled) {
              button.focus();
              expect(document.activeElement).not.toBe(button);
              return;
            }
            button.focus();
            await userEvent.keyboard(" ");
          },
          MODEL_SET: async ({ value }) => {
            model.value = value;
            await nextTick();
          },
          VISIBLE_SET: async ({ value }) => {
            visible.value = value;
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
          FORM_SUBMIT: async () => {
            await userEvent.click(screen.getByRole("button", { name: "Submit" }));
            await waitFor(() => expect(visible.value).toBe(false));
          },
          FORM_RESET: async () => {
            await userEvent.click(screen.getByRole("button", { name: "Reset" }));
            await waitFor(() => {
              expect(model.value).toBe("init");
              expect(visible.value).toBe(false);
            });
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): PasswordInputObservation => {
          const el = control();
          const button = toggle();
          const active = document.activeElement;
          const focusTarget = active === el ? "input" : active === button ? "toggle" : "none";
          return {
            value: el.value,
            modelValue: model.value,
            visible: visible.value,
            inputType: el.type,
            ariaPressed: button.getAttribute("aria-pressed"),
            dataState: root().getAttribute("data-state"),
            filled: el.hasAttribute("data-filled"),
            focusTarget,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): PasswordInputObservation => {
      const { value, visible, focusTarget } = snapshot.context;
      return {
        value,
        modelValue: value,
        visible,
        inputType: visible ? "text" : "password",
        ariaPressed: String(visible),
        dataState: visible ? "visible" : "hidden",
        filled: value !== "",
        focusTarget,
      };
    },
  });
}

describe("JokiPasswordInput model-based tests", () => {
  test("covers typing, container focus, pointer & keyboard toggles, submit masking, reset, and disabled/readonly guards", async () => {
    const { coverage } = await testPaths(passwordInputModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.context.value !== "",
          snapshot.context.visible,
          snapshot.context.disabled,
          snapshot.context.readonly,
          snapshot.context.focusTarget,
        ]),
      events: {
        TYPE: [{ case: "type-a", generate: fc.constant({ text: "a" }) }],
        MODEL_SET: [
          { case: "filled", generate: fc.constant({ value: "secret" }) },
          { case: "empty", generate: fc.constant({ value: "" }) },
        ],
        VISIBLE_SET: [
          { case: "show", generate: fc.constant({ value: true }) },
          { case: "hide", generate: fc.constant({ value: false }) },
        ],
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
          "type, pointer toggle, and submit hides password": [
            ({ event }) => event.type === "TYPE",
            ({ event }) => event.type === "CLICK_TOGGLE_POINTER",
            ({ event }) => event.type === "FORM_SUBMIT",
          ],
          "keyboard toggle keeps focus on toggle, container click returns focus, reset hides and restores default": [
            ({ event }) => event.type === "PRESS_TOGGLE_SPACE",
            ({ event }) => event.type === "CLICK_CONTAINER",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "readonly blocks edits while still allowing visibility toggle": [
            ({ event }) => event.type === "SET_READONLY" && event.value,
            ({ event }) => event.type === "TYPE",
            ({ event }) => event.type === "CLICK_TOGGLE_POINTER",
          ],
          "disabled blocks edits and toggle": [
            ({ event }) => event.type === "SET_DISABLED" && event.value,
            ({ event }) => event.type === "CLICK_TOGGLE_POINTER",
          ],
        },
      },
      sut: createPasswordInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of typing, toggles, container clicks, v-model, disabled/readonly, submit, and reset match the model", async () => {
    const { coverage } = await propertyTest(passwordInputModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        TYPE: fc.constantFrom({ text: "a" }, { text: "b" }),
        CLICK_CONTAINER: fc.constant({}),
        CLICK_TOGGLE_POINTER: fc.constant({}),
        PRESS_TOGGLE_SPACE: fc.constant({}),
        MODEL_SET: fc.constantFrom({ value: "" }, { value: "secret" }),
        VISIBLE_SET: fc.record({ value: fc.boolean() }),
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        SET_READONLY: fc.record({ value: fc.boolean() }),
        FORM_SUBMIT: fc.constant({}),
        FORM_RESET: fc.constant({}),
      },
      sut: createPasswordInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

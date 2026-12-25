import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledNumberInput from "./fixtures/ControlledNumberInput.vue";
import { numberInputModel } from "./number-input.model.ts";

interface NumberInputObservation {
  readonly ariaValueNow: string | null;
  readonly inputValue: string;
  readonly incAtBound: boolean;
  readonly decAtBound: boolean;
  readonly formValue: string | null;
  readonly commits: number;
}

function createNumberInputSut() {
  return createSut(numberInputModel, {
    create: () => {
      const model = shallowRef<number | null>(5);
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);

      const view = render(
        withProps(ControlledNumberInput, () => ({
          modelValue: model.value,
          disabled: disabled.value,
          readonly: readonly.value,
          "onUpdate:modelValue": (next: number | null) => {
            model.value = next;
          },
        })),
      );

      const input = () => screen.getByRole<HTMLInputElement>("spinbutton", { name: "Count" });
      const inc = () => screen.getByRole<HTMLButtonElement>("button", { name: "Increase count" });
      const dec = () => screen.getByRole<HTMLButtonElement>("button", { name: "Decrease count" });
      const form = () => view.container.querySelector("form")!;

      const focusAndKey = async (key: string) => {
        const el = input();
        if (el.disabled) return;
        el.focus();
        await userEvent.keyboard(key);
      };

      const pressButton = async (btn: HTMLButtonElement) => {
        if (btn.disabled || btn.getAttribute("aria-disabled") === "true") {
          btn.click();
          return;
        }
        await userEvent.click(btn);
      };

      return {
        events: {
          ARROW_UP: () => focusAndKey("{ArrowUp}"),
          ARROW_DOWN: () => focusAndKey("{ArrowDown}"),
          SHIFT_ARROW_UP: () => focusAndKey("{Shift>}{ArrowUp}{/Shift}"),
          ALT_ARROW_UP: () => focusAndKey("{Alt>}{ArrowUp}{/Alt}"),
          PAGE_DOWN: () => focusAndKey("{PageDown}"),
          HOME: () => focusAndKey("{Home}"),
          END: () => focusAndKey("{End}"),
          CLICK_INC: () => pressButton(inc()),
          CLICK_DEC: () => pressButton(dec()),
          TYPE_RAW: async ({ text }) => {
            const el = input();
            if (el.disabled || el.readOnly) return;
            el.focus();
            el.value = text;
            el.dispatchEvent(new Event("input", { bubbles: true }));
            await nextTick();
          },
          COMMIT_ENTER: () => focusAndKey("{Enter}"),
          COMMIT_BLUR: async () => {
            const el = input();
            if (el.disabled) return;
            el.focus();
            el.blur();
            await nextTick();
          },
          MODEL_SET: async ({ value }) => {
            model.value = value;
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
            form().reset();
            await new Promise<void>((resolve) => setTimeout(resolve, 0));
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): NumberInputObservation => {
          const el = input();
          const data = new FormData(form());
          const rawForm = data.get("count");
          return {
            ariaValueNow: el.getAttribute("aria-valuenow"),
            inputValue: el.value,
            incAtBound: inc().hasAttribute("data-at-bound"),
            decAtBound: dec().hasAttribute("data-at-bound"),
            formValue: typeof rawForm === "string" ? rawForm : null,
            commits: Number(screen.getByTestId("commits").textContent),
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): NumberInputObservation => {
      const { value, draft, disabled, commits } = snapshot.context;
      return {
        ariaValueNow: value === null ? null : String(value),
        inputValue: draft !== null ? draft : value === null ? "" : String(value),
        incAtBound: value !== null && value >= 10,
        decAtBound: value !== null && value <= 0,
        formValue: disabled ? null : value === null ? "" : String(value),
        commits,
      };
    },
  });
}

describe("JokiNumberInput model-based tests", () => {
  test("covers idle and editing states, type-then-step, modifiers, bounds, steppers, commits, disabled/readonly, v-model, and reset", async () => {
    const { coverage } = await testPaths(numberInputModel, {
      samples: 1,
      serializeState: (snapshot) => {
        const v = snapshot.context.value;
        const bucket = v === null ? "empty" : v <= 0 ? "min" : v >= 10 ? "max" : "mid";
        return JSON.stringify([
          snapshot.value,
          bucket,
          snapshot.context.draft !== null,
          snapshot.context.disabled,
          snapshot.context.readonly,
        ]);
      },
      events: {
        TYPE_RAW: [
          { case: "out-of-bounds", generate: fc.constant({ text: "42" }) },
          { case: "clear", generate: fc.constant({ text: "" }) },
          { case: "invalid", generate: fc.constant({ text: "abc" }) },
        ],
        MODEL_SET: [
          { case: "eight", generate: fc.constant({ value: 8 }) },
          { case: "empty", generate: fc.constant({ value: null }) },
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
          "type out-of-bounds then ArrowDown steps from typed text and commits": [
            ({ event }) => event.type === "TYPE_RAW" && event.text === "42",
            ({ event }) => event.type === "ARROW_DOWN",
          ],
          "type empty then Shift+ArrowUp steps by largeStep from 0": [
            ({ event }) => event.type === "TYPE_RAW" && event.text === "",
            ({ event }) => event.type === "SHIFT_ARROW_UP",
          ],
          "End, Home, Alt+ArrowUp, PageDown, and form reset match model": [
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "ALT_ARROW_UP",
            ({ event }) => event.type === "PAGE_DOWN",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "type invalid text then blur reverts without committing": [
            ({ event }) => event.type === "TYPE_RAW" && event.text === "abc",
            ({ event }) => event.type === "COMMIT_BLUR",
          ],
          "readonly blocks clicks and arrows while disabled omits form value": [
            ({ event }) => event.type === "SET_READONLY" && event.value,
            ({ event }) => event.type === "CLICK_INC",
            ({ event }) => event.type === "SET_DISABLED" && event.value,
            ({ event }) => event.type === "MODEL_SET" && event.value === 8,
            ({ event }) => event.type === "CLICK_DEC",
          ],
        },
      },
      sut: createNumberInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of typing, stepping, committing, steppers, v-model, disabled/readonly, and reset match the model", async () => {
    const { coverage } = await propertyTest(numberInputModel, {
      seed: 2026,
      numRuns: 18,
      maxCommands: 10,
      events: {
        ARROW_UP: fc.constant({}),
        ARROW_DOWN: fc.constant({}),
        SHIFT_ARROW_UP: fc.constant({}),
        ALT_ARROW_UP: fc.constant({}),
        PAGE_DOWN: fc.constant({}),
        HOME: fc.constant({}),
        END: fc.constant({}),
        CLICK_INC: fc.constant({}),
        CLICK_DEC: fc.constant({}),
        TYPE_RAW: fc.constantFrom({ text: "7" }, { text: "42" }, { text: "" }, { text: "abc" }),
        COMMIT_ENTER: fc.constant({}),
        COMMIT_BLUR: fc.constant({}),
        MODEL_SET: fc.constantFrom({ value: 0 }, { value: 5 }, { value: 10 }, { value: null }),
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        SET_READONLY: fc.record({ value: fc.boolean() }),
        FORM_RESET: fc.constant({}),
      },
      sut: createNumberInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import { createOtpInputController } from "../../src/index.js";
import { rootDataState, slotsOf } from "../../src/otp-input/otp-input-model.js";
import ControlledOtpInputMbt from "./fixtures/ControlledOtpInputMbt.vue";
import { otpInputMbtModel } from "./otp-input.model.ts";

interface OtpSlotObservation {
  readonly text: string;
  readonly state: "active" | "idle";
  readonly fakeCaret: boolean;
}

interface OtpObservation {
  readonly value: string;
  readonly modelValue: string;
  readonly rootState: "empty" | "partial" | "complete";
  readonly focused: boolean;
  readonly selection: readonly [number, number] | null;
  readonly slots: readonly OtpSlotObservation[];
  readonly completeCount: number;
  readonly formSubmitsValue: string | null;
}

function dispatchPaste(target: HTMLInputElement, text: string): void {
  const clipboardData = new DataTransfer();
  clipboardData.setData("text/plain", text);
  target.dispatchEvent(
    new ClipboardEvent("paste", {
      bubbles: true,
      cancelable: true,
      clipboardData,
    }),
  );
}

function createOtpInputSut() {
  return createSut(otpInputMbtModel, {
    create: () => {
      const model = shallowRef("");
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);
      const rtl = shallowRef(false);
      const completeCount = shallowRef(0);
      const controller = createOtpInputController();

      const view = render(
        withProps(ControlledOtpInputMbt, () => ({
          modelValue: model.value,
          defaultValue: "12",
          length: 4,
          disabled: disabled.value,
          readonly: readonly.value,
          dir: rtl.value ? ("rtl" as const) : ("ltr" as const),
          controller,
          "onUpdate:modelValue": (next: string) => {
            model.value = next;
          },
          onComplete: () => {
            completeCount.value += 1;
          },
        })),
      );

      const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Code" });
      const root = () => screen.getByTestId("mbt-root");
      const slotEls = () => screen.getAllByTestId("mbt-slot");
      const outside = () => screen.getByTestId("mbt-outside");
      const form = () => view.container.querySelector("form")!;

      return {
        events: {
          FOCUS: async () => {
            const el = input();
            el.focus();
            await nextTick();
          },
          BLUR: async () => {
            outside().focus();
            await nextTick();
          },
          TYPE_CHAR: async ({ char }) => {
            const el = input();
            if (el.disabled || document.activeElement !== el) return;
            await userEvent.keyboard(char);
          },
          BACKSPACE: async () => {
            const el = input();
            if (el.disabled || document.activeElement !== el) return;
            await userEvent.keyboard("{Backspace}");
          },
          PRESS_KEY: async ({ key }) => {
            const el = input();
            if (el.disabled || document.activeElement !== el) return;
            await userEvent.keyboard(`{${key}}`);
          },
          CLICK_SLOT: async ({ index }) => {
            const el = input();
            if (el.disabled) return;
            const slot = slotEls()[index]!;
            const box = slot.getBoundingClientRect();
            const clientX = box.left + box.width / 2;
            const clientY = box.top + box.height / 2;
            el.dispatchEvent(
              new PointerEvent("pointerdown", {
                bubbles: true,
                cancelable: true,
                pointerType: "mouse",
                clientX,
                clientY,
              }),
            );
            el.dispatchEvent(
              new MouseEvent("mousedown", {
                bubbles: true,
                cancelable: true,
                button: 0,
                clientX,
                clientY,
              }),
            );
            el.dispatchEvent(
              new MouseEvent("mouseup", {
                bubbles: true,
                cancelable: true,
                button: 0,
                clientX,
                clientY,
              }),
            );
            el.dispatchEvent(
              new MouseEvent("click", {
                bubbles: true,
                cancelable: true,
                button: 0,
                clientX,
                clientY,
              }),
            );
            await nextTick();
          },
          PASTE: async ({ text }) => {
            const el = input();
            if (el.disabled || document.activeElement !== el) return;
            dispatchPaste(el, text);
            await nextTick();
          },
          CONTROLLER_SET: async ({ value }) => {
            controller.setValue(value);
            await nextTick();
          },
          CONTROLLER_CLEAR: async () => {
            controller.clear();
            await nextTick();
          },
          FORM_RESET: async () => {
            form().reset();
            await waitFor(() => expect(model.value).toBe("12"));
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
          SET_RTL: async ({ value }) => {
            rtl.value = value;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): OtpObservation => {
          const el = input();
          const isFocusedNow = document.activeElement === el;
          const data = new FormData(form());
          const entry = data.get("code");
          return {
            value: el.value,
            modelValue: model.value,
            rootState: root().getAttribute("data-state") as "empty" | "partial" | "complete",
            focused: isFocusedNow,
            selection: isFocusedNow ? [el.selectionStart ?? 0, el.selectionEnd ?? 0] : null,
            slots: slotEls().map((slot) => ({
              text: slot.textContent?.trim() ?? "",
              state: slot.getAttribute("data-state") as "active" | "idle",
              fakeCaret: slot.hasAttribute("data-fake-caret"),
            })),
            completeCount: completeCount.value,
            formSubmitsValue: typeof entry === "string" ? entry : null,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): OtpObservation => {
      const { value, length, focused, selection, disabled, completeCount } = snapshot.context;
      const projectedSlots = slotsOf(value, length, focused ? selection : null);
      return {
        value,
        modelValue: value,
        rootState: rootDataState(value, length),
        focused,
        selection: focused ? [selection.start, selection.end] : null,
        slots: projectedSlots.map((slot) => ({
          text: slot.char ?? "",
          state: slot.active ? "active" : "idle",
          fakeCaret: slot.hasFakeCaret,
        })),
        completeCount,
        formSubmitsValue: disabled ? null : value,
      };
    },
  });
}

describe("JokiOtpInput model-based tests", () => {
  test("covers typing, middle-slot Backspace+retype with controlled caret preservation, paste, RTL arrows, controller, and reset", async () => {
    const { coverage } = await testPaths(otpInputMbtModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.context.value.length,
          snapshot.context.focused,
          snapshot.context.afterDelete,
          snapshot.context.disabled,
          snapshot.context.readonly,
          snapshot.context.rtl,
        ]),
      events: {
        TYPE_CHAR: [
          { case: "digit", generate: fc.constant({ char: "7" }) },
          { case: "invalid", generate: fc.constant({ char: "x" }) },
        ],
        PRESS_KEY: [
          { case: "left", generate: fc.constant({ key: "ArrowLeft" as const }) },
          { case: "right", generate: fc.constant({ key: "ArrowRight" as const }) },
          { case: "home", generate: fc.constant({ key: "Home" as const }) },
          { case: "end", generate: fc.constant({ key: "End" as const }) },
        ],
        CLICK_SLOT: [{ case: "slot-1", generate: fc.constant({ index: 1 }) }],
        PASTE: [{ case: "full-dashed", generate: fc.constant({ text: "48-29" }) }],
        CONTROLLER_SET: [{ case: "fill", generate: fc.constant({ value: "9012" }) }],
        SET_DISABLED: [
          { case: "disable", generate: fc.constant({ value: true }) },
          { case: "enable", generate: fc.constant({ value: false }) },
        ],
        SET_READONLY: [
          { case: "readonly", generate: fc.constant({ value: true }) },
          { case: "editable", generate: fc.constant({ value: false }) },
        ],
        SET_RTL: [
          { case: "rtl", generate: fc.constant({ value: true }) },
          { case: "ltr", generate: fc.constant({ value: false }) },
        ],
      },
      cover: {
        requirements: {
          "paste full code, click middle slot, Backspace, and retype in place": [
            ({ event }) => event.type === "FOCUS",
            ({ event }) => event.type === "PASTE",
            ({ event }) => event.type === "CLICK_SLOT",
            ({ event }) => event.type === "BACKSPACE",
            ({ event }) => event.type === "TYPE_CHAR" && event.char === "7",
          ],
          "RTL arrow navigation, controller clear/set, and form reset": [
            ({ event }) => event.type === "SET_RTL" && event.value,
            ({ event }) => event.type === "CONTROLLER_SET",
            ({ event }) => event.type === "FOCUS",
            ({ event }) => event.type === "PRESS_KEY" && event.key === "ArrowRight",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "readonly and disabled block edits cleanly": [
            ({ event }) => event.type === "SET_READONLY" && event.value,
            ({ event }) => event.type === "TYPE_CHAR" && event.char === "7",
            ({ event }) => event.type === "SET_DISABLED" && event.value,
          ],
        },
      },
      sut: createOtpInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of focus, typing, Backspace, slot clicks, arrows, paste, controller, readonly/disabled, RTL, and reset match the model", async () => {
    const { coverage } = await propertyTest(otpInputMbtModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 12,
      events: {
        FOCUS: fc.constant({}),
        BLUR: fc.constant({}),
        TYPE_CHAR: fc.constantFrom({ char: "3" }, { char: "7" }, { char: "a" }),
        BACKSPACE: fc.constant({}),
        PRESS_KEY: fc.constantFrom(
          { key: "ArrowLeft" as const },
          { key: "ArrowRight" as const },
          { key: "Home" as const },
          { key: "End" as const },
        ),
        CLICK_SLOT: fc.constantFrom({ index: 0 }, { index: 1 }, { index: 2 }, { index: 3 }),
        PASTE: fc.constantFrom({ text: "48-29" }, { text: "56" }, { text: "bad!" }),
        CONTROLLER_SET: fc.constantFrom({ value: "9012" }, { value: "5" }),
        CONTROLLER_CLEAR: fc.constant({}),
        FORM_RESET: fc.constant({}),
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        SET_READONLY: fc.record({ value: fc.boolean() }),
        SET_RTL: fc.record({ value: fc.boolean() }),
      },
      sut: createOtpInputSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import { createOtpInputController } from "../../src/index.js";
import ControlledOtpInputMbt from "./fixtures/ControlledOtpInputMbt.vue";
import {
  controlledOtpInputMbtModel,
  uncontrolledOtpInputMbtModel,
} from "./otp-input.model.ts";

interface OtpSlotObservation {
  readonly text: string;
  readonly state: "active" | "idle";
  readonly fakeCaret: boolean;
  readonly masked: boolean;
}

interface OtpObservation {
  readonly value: string;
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

function expectedMaskSymbol(mask: boolean | string): string | null {
  if (mask === true) return "•";
  return typeof mask === "string" && mask.length > 0 ? mask : null;
}

function createOtpInputSut(mode: "controlled" | "uncontrolled") {
  const machine = mode === "controlled" ? controlledOtpInputMbtModel : uncontrolledOtpInputMbtModel;
  return createSut(machine, {
    create: () => {
      const model = shallowRef("");
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);
      const rtl = shallowRef(false);
      const mask = shallowRef<boolean | string>(false);
      const cancelChar = shallowRef<string | undefined>(undefined);
      const completeCount = shallowRef(0);
      const controller = createOtpInputController();

      const view = render(
        withProps(ControlledOtpInputMbt, () => ({
          controlled: mode === "controlled",
          modelValue: model.value,
          defaultValue: "12",
          length: 4,
          disabled: disabled.value,
          readonly: readonly.value,
          dir: rtl.value ? ("rtl" as const) : ("ltr" as const),
          mask: mask.value,
          cancelChar: cancelChar.value,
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
            input().focus();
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
          DELETE: async () => {
            const el = input();
            if (el.disabled || document.activeElement !== el) return;
            await userEvent.keyboard("{Delete}");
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
            const canceled = cancelChar.value !== undefined && "12".includes(cancelChar.value);
            const expected = canceled ? input().value : "12";
            const expectedRootState =
              expected.length === 0 ? "empty" : expected.length >= 4 ? "complete" : "partial";
            form().reset();
            await waitFor(() => {
              expect(input().value).toBe(expected);
              expect(root().getAttribute("data-state")).toBe(expectedRootState);
              if (mode === "controlled") expect(model.value).toBe(expected);
            });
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
          SET_MASK: async ({ value }) => {
            mask.value = value;
            await nextTick();
          },
          SET_CANCEL_CHAR: async ({ char }) => {
            cancelChar.value = char ?? undefined;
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
            rootState: root().getAttribute("data-state") as "empty" | "partial" | "complete",
            focused: isFocusedNow,
            selection: isFocusedNow ? [el.selectionStart ?? 0, el.selectionEnd ?? 0] : null,
            slots: slotEls().map((slot) => ({
              text: slot.textContent?.trim() ?? "",
              state: slot.getAttribute("data-state") as "active" | "idle",
              fakeCaret: slot.hasAttribute("data-fake-caret"),
              masked: slot.hasAttribute("data-masked"),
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
      const { value, length, focused, selection, disabled, mask, completeCount } = snapshot.context;
      const maskGlyph = expectedMaskSymbol(mask);
      const projectedSlots: OtpSlotObservation[] = [];
      for (let index = 0; index < length; index += 1) {
        const char = index < value.length ? value[index]! : null;
        const active =
          focused &&
          (selection.start === selection.end
            ? index === selection.start
            : index >= selection.start && index < selection.end);
        projectedSlots.push({
          text: char === null ? "" : (maskGlyph ?? char),
          state: active ? "active" : "idle",
          fakeCaret: active && char === null,
          masked: char !== null && maskGlyph !== null,
        });
      }
      return {
        value,
        rootState: value.length === 0 ? "empty" : value.length >= length ? "complete" : "partial",
        focused,
        selection: focused ? [selection.start, selection.end] : null,
        slots: projectedSlots,
        completeCount,
        formSubmitsValue: disabled ? null : value,
      };
    },
  });
}

describe("JokiOtpInput model-based tests", () => {
  test("controlled: covers typing, middle-slot Backspace/Delete+retype, Unicode paste, cancellation, mask, RTL arrows, controller, and reset", async () => {
    const { coverage } = await testPaths(controlledOtpInputMbtModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.context.value.length,
          snapshot.context.focused,
          snapshot.context.afterDelete,
          snapshot.context.disabled,
          snapshot.context.readonly,
          snapshot.context.rtl,
          snapshot.context.mask !== false,
          snapshot.context.cancelChar !== null,
        ]),
      events: {
        TYPE_CHAR: [
          { case: "digit", generate: fc.constant({ char: "7" }) },
          { case: "canceled-digit", generate: fc.constant({ char: "5" }) },
          { case: "invalid", generate: fc.constant({ char: "x" }) },
        ],
        PRESS_KEY: [
          { case: "left", generate: fc.constant({ key: "ArrowLeft" as const }) },
          { case: "right", generate: fc.constant({ key: "ArrowRight" as const }) },
          { case: "home", generate: fc.constant({ key: "Home" as const }) },
          { case: "end", generate: fc.constant({ key: "End" as const }) },
        ],
        CLICK_SLOT: [{ case: "slot-1", generate: fc.constant({ index: 1 }) }],
        PASTE: [
          { case: "full-dashed", generate: fc.constant({ text: "48-29" }) },
          { case: "unicode-fullwidth", generate: fc.constant({ text: "１２" }) },
          { case: "canceled-full", generate: fc.constant({ text: "5555" }) },
        ],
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
        SET_MASK: [
          { case: "mask-on", generate: fc.constant({ value: true }) },
          { case: "mask-off", generate: fc.constant({ value: false }) },
        ],
        SET_CANCEL_CHAR: [
          { case: "cancel-5", generate: fc.constant({ char: "5" }) },
          { case: "cancel-off", generate: fc.constant({ char: null }) },
        ],
      },
      cover: {
        requirements: {
          "paste full code, click middle slot, Backspace/Delete, and retype in place": [
            ({ event }) => event.type === "FOCUS",
            ({ event }) => event.type === "PASTE" && event.text === "48-29",
            ({ event }) => event.type === "CLICK_SLOT",
            ({ event }) => event.type === "BACKSPACE",
            ({ event }) => event.type === "DELETE",
            ({ event }) => event.type === "TYPE_CHAR" && event.char === "7",
          ],
          "masking, cancellation, Unicode paste, RTL navigation, and form reset": [
            ({ event }) => event.type === "SET_MASK" && event.value === true,
            ({ event }) => event.type === "SET_CANCEL_CHAR" && event.char === "5",
            ({ event }) => event.type === "FOCUS",
            ({ event }) => event.type === "TYPE_CHAR" && event.char === "5",
            ({ event }) => event.type === "PASTE" && event.text === "１２",
            ({ event }) => event.type === "PASTE" && event.text === "5555",
            ({ event }) => event.type === "SET_RTL" && event.value,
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
      sut: createOtpInputSut("controlled"),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("controlled and uncontrolled random interleavings match the independent oracle", async () => {
    for (const mode of ["controlled", "uncontrolled"] as const) {
      const model =
        mode === "controlled" ? controlledOtpInputMbtModel : uncontrolledOtpInputMbtModel;
      const { coverage } = await propertyTest(model, {
        seed: 2026,
        numRuns: 12,
        maxCommands: 12,
        events: {
          FOCUS: fc.constant({}),
          BLUR: fc.constant({}),
          TYPE_CHAR: fc.constantFrom({ char: "3" }, { char: "5" }, { char: "7" }, { char: "a" }),
          BACKSPACE: fc.constant({}),
          DELETE: fc.constant({}),
          PRESS_KEY: fc.constantFrom(
            { key: "ArrowLeft" as const },
            { key: "ArrowRight" as const },
            { key: "Home" as const },
            { key: "End" as const },
          ),
          CLICK_SLOT: fc.constantFrom({ index: 0 }, { index: 1 }, { index: 2 }, { index: 3 }),
          PASTE: fc.constantFrom(
            { text: "48-29" },
            { text: "１２" },
            { text: "٤٨" },
            { text: "5555" },
            { text: "bad!" },
          ),
          CONTROLLER_SET: fc.constantFrom({ value: "9012" }, { value: "5" }),
          CONTROLLER_CLEAR: fc.constant({}),
          FORM_RESET: fc.constant({}),
          SET_DISABLED: fc.record({ value: fc.boolean() }),
          SET_READONLY: fc.record({ value: fc.boolean() }),
          SET_RTL: fc.record({ value: fc.boolean() }),
          SET_MASK: fc.constantFrom({ value: false }, { value: true }, { value: "*" }),
          SET_CANCEL_CHAR: fc.constantFrom({ char: null }, { char: "5" }),
        },
        sut: createOtpInputSut(mode),
      });

      assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
    }
  });
});

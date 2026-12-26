import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { nextTick, shallowRef } from "vue";

import { createDateInputController } from "../../src/index.ts";
import {
  controlledDateInputMbtModel,
  uncontrolledDateInputMbtModel,
  type SegmentName,
} from "./date-input.model.ts";
import ControlledDateInputMbt from "./fixtures/ControlledDateInputMbt.vue";

interface DateInputObservation {
  readonly value: string | null;
  readonly rootState: "empty" | "partial" | "filled";
  readonly month: string;
  readonly day: string;
  readonly year: string;
  readonly focused: SegmentName | null;
  readonly formSubmits: string | null;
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

function pad(n: number | null, width: number): string {
  return n === null ? "" : String(n).padStart(width, "0");
}

function createDateInputSut(mode: "controlled" | "uncontrolled") {
  const machine =
    mode === "controlled" ? controlledDateInputMbtModel : uncontrolledDateInputMbtModel;

  return createSut(machine, {
    create: () => {
      const model = shallowRef<string | null>(null);
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);
      const rtl = shallowRef(false);
      const cancelValue = shallowRef<string | null | undefined>(undefined);
      const controller = createDateInputController();

      const view = render(
        withProps(ControlledDateInputMbt, () => ({
          controlled: mode === "controlled",
          modelValue: model.value,
          defaultValue: "2026-11-02",
          disabled: disabled.value,
          readonly: readonly.value,
          dir: rtl.value ? ("rtl" as const) : ("ltr" as const),
          cancelValue: cancelValue.value,
          controller,
          "onUpdate:modelValue": (next: string | null) => {
            model.value = next;
          },
        })),
      );

      const root = () => screen.getByTestId("mbt-root");
      const seg = (type: SegmentName) =>
        view.container.querySelector<HTMLInputElement>(`[role="spinbutton"][data-type="${type}"]`)!;
      const outside = () => screen.getByTestId("mbt-outside");
      const form = () => view.container.querySelector("form")!;

      const activeSegment = (): HTMLInputElement | null => {
        for (const name of ["month", "day", "year"] as const) {
          const el = seg(name);
          if (document.activeElement === el) return el;
        }
        return null;
      };

      return {
        events: {
          FOCUS: async ({ segment }) => {
            const el = seg(segment);
            if (el.disabled) return;
            el.focus();
            await nextTick();
          },
          BLUR: async () => {
            outside().focus();
            await nextTick();
          },
          TYPE_DIGIT: async ({ digit }) => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
            await userEvent.keyboard(digit);
          },
          TYPE_SEPARATOR: async () => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
            await userEvent.keyboard("/");
          },
          STEP_KEY: async ({ key }) => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
            await userEvent.keyboard(`{${key}}`);
          },
          NAV_KEY: async ({ key }) => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
            await userEvent.keyboard(`{${key}}`);
          },
          BACKSPACE: async () => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
            await userEvent.keyboard("{Backspace}");
          },
          DELETE: async () => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
            await userEvent.keyboard("{Delete}");
          },
          ENTER: async () => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
            await userEvent.keyboard("{Enter}");
          },
          PASTE: async ({ text }) => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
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
            const canceled = cancelValue.value === "2026-11-02";
            const expected = canceled ? controller.getValue() : "2026-11-02";
            const expectedMonth = expected === null ? "" : expected.slice(5, 7);
            form().reset();
            await waitFor(() => {
              expect(controller.getValue()).toBe(expected);
              if (mode === "controlled") expect(model.value).toBe(expected);
              expect(seg("month").value).toBe(expectedMonth);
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
          SET_CANCEL_VALUE: async ({ value }) => {
            cancelValue.value = value ?? undefined;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): DateInputObservation => {
          const data = new FormData(form());
          const entry = data.get("date");
          let focused: SegmentName | null = null;
          for (const name of ["month", "day", "year"] as const) {
            if (document.activeElement === seg(name)) focused = name;
          }
          return {
            value: controller.getValue(),
            rootState: root().getAttribute("data-state") as "empty" | "partial" | "filled",
            month: seg("month").value,
            day: seg("day").value,
            year: seg("year").value,
            focused,
            formSubmits: typeof entry === "string" ? entry : null,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): DateInputObservation => {
      const c = snapshot.context;
      const month = c.bufferSegment === "month" ? c.bufferText : pad(c.month, 2);
      const day = c.bufferSegment === "day" ? c.bufferText : pad(c.day, 2);
      const year = c.bufferSegment === "year" ? c.bufferText : pad(c.year, 4);
      const hasAny = c.month !== null || c.day !== null || c.year !== null || c.bufferSegment !== null;
      return {
        value: c.value,
        rootState: c.value !== null ? "filled" : hasAny ? "partial" : "empty",
        month,
        day,
        year,
        focused: c.focused,
        formSubmits: c.disabled ? null : (c.value ?? ""),
      };
    },
  });
}

describe("JokiDateInput model-based tests", () => {
  test("controlled: covers typing, separator swallowing, step keys, clamping, paste, cancel, RTL, and reset", async () => {
    const { coverage } = await testPaths(controlledDateInputMbtModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.context.value !== null,
          snapshot.context.bufferSegment,
          snapshot.context.advancedTo,
          snapshot.context.focused,
          snapshot.context.disabled,
          snapshot.context.readonly,
          snapshot.context.rtl,
          snapshot.context.cancelValue !== null,
        ]),
      events: {
        FOCUS: [
          { case: "month", generate: fc.constant({ segment: "month" as const }) },
          { case: "day", generate: fc.constant({ segment: "day" as const }) },
          { case: "year", generate: fc.constant({ segment: "year" as const }) },
        ],
        TYPE_DIGIT: [
          { case: "0", generate: fc.constant({ digit: "0" }) },
          { case: "1", generate: fc.constant({ digit: "1" }) },
          { case: "2", generate: fc.constant({ digit: "2" }) },
          { case: "4", generate: fc.constant({ digit: "4" }) },
        ],
        STEP_KEY: [
          { case: "up", generate: fc.constant({ key: "ArrowUp" as const }) },
          { case: "down", generate: fc.constant({ key: "ArrowDown" as const }) },
          { case: "pageUp", generate: fc.constant({ key: "PageUp" as const }) },
          { case: "end", generate: fc.constant({ key: "End" as const }) },
          { case: "home", generate: fc.constant({ key: "Home" as const }) },
        ],
        NAV_KEY: [
          { case: "left", generate: fc.constant({ key: "ArrowLeft" as const }) },
          { case: "right", generate: fc.constant({ key: "ArrowRight" as const }) },
        ],
        PASTE: [
          { case: "jan31", generate: fc.constant({ text: "2026-01-31" }) },
          { case: "dec25", generate: fc.constant({ text: "2026-12-25" }) },
        ],
        CONTROLLER_SET: [{ case: "leap", generate: fc.constant({ value: "2024-02-29" }) }],
        SET_DISABLED: [
          { case: "on", generate: fc.constant({ value: true }) },
          { case: "off", generate: fc.constant({ value: false }) },
        ],
        SET_READONLY: [
          { case: "on", generate: fc.constant({ value: true }) },
          { case: "off", generate: fc.constant({ value: false }) },
        ],
        SET_RTL: [
          { case: "rtl", generate: fc.constant({ value: true }) },
          { case: "ltr", generate: fc.constant({ value: false }) },
        ],
        SET_CANCEL_VALUE: [
          { case: "cancel", generate: fc.constant({ value: "2026-12-25" }) },
          { case: "off", generate: fc.constant({ value: null }) },
        ],
      },
      cover: {
        requirements: {
          "leading zero in empty month marks partial before completing": [
            ({ event }) => event.type === "FOCUS" && event.segment === "month",
            ({ event }) => event.type === "TYPE_DIGIT" && event.digit === "0",
            ({ event }) => event.type === "TYPE_DIGIT" && event.digit === "4",
          ],
          "type with auto-advance, swallow trailing separator, backspace, and commit via Enter": [
            ({ event }) => event.type === "FOCUS" && event.segment === "month",
            ({ event }) => event.type === "TYPE_DIGIT" && event.digit === "4",
            ({ event }) => event.type === "TYPE_SEPARATOR",
            ({ event }) => event.type === "TYPE_DIGIT" && event.digit === "1",
            ({ event }) => event.type === "ENTER",
            ({ event }) => event.type === "BACKSPACE",
          ],
          "paste Jan 31, clamp to Feb 28 on ArrowUp, RTL arrows, cancel, and form reset": [
            ({ event }) => event.type === "FOCUS" && event.segment === "month",
            ({ event }) => event.type === "PASTE" && event.text === "2026-01-31",
            ({ event }) => event.type === "STEP_KEY" && event.key === "ArrowUp",
            ({ event }) => event.type === "SET_RTL" && event.value,
            ({ event }) => event.type === "NAV_KEY" && event.key === "ArrowLeft",
            ({ event }) => event.type === "SET_CANCEL_VALUE" && event.value === "2026-12-25",
            ({ event }) => event.type === "PASTE" && event.text === "2026-12-25",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "readonly and disabled block edits cleanly": [
            ({ event }) => event.type === "SET_READONLY" && event.value,
            ({ event }) => event.type === "STEP_KEY" && event.key === "ArrowUp",
            ({ event }) => event.type === "SET_DISABLED" && event.value,
          ],
        },
      },
      sut: createDateInputSut("controlled"),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("controlled and uncontrolled random interleavings match the independent oracle", async () => {
    for (const mode of ["controlled", "uncontrolled"] as const) {
      const model =
        mode === "controlled" ? controlledDateInputMbtModel : uncontrolledDateInputMbtModel;

      const { coverage } = await propertyTest(model, {
        seed: 2026,
        numRuns: 12,
        maxCommands: 12,
        events: {
          FOCUS: fc.constantFrom(
            { segment: "month" as const },
            { segment: "day" as const },
            { segment: "year" as const },
          ),
          BLUR: fc.constant({}),
          TYPE_DIGIT: fc.constantFrom(
            { digit: "0" },
            { digit: "1" },
            { digit: "2" },
            { digit: "4" },
            { digit: "9" },
          ),
          TYPE_SEPARATOR: fc.constant({}),
          STEP_KEY: fc.constantFrom(
            { key: "ArrowUp" as const },
            { key: "ArrowDown" as const },
            { key: "PageUp" as const },
            { key: "PageDown" as const },
            { key: "Home" as const },
            { key: "End" as const },
          ),
          NAV_KEY: fc.constantFrom(
            { key: "ArrowLeft" as const },
            { key: "ArrowRight" as const },
          ),
          BACKSPACE: fc.constant({}),
          DELETE: fc.constant({}),
          ENTER: fc.constant({}),
          PASTE: fc.constantFrom(
            { text: "2026-01-31" },
            { text: "2024-02-29" },
            { text: "2026-12-25" },
            { text: "not-a-date" },
          ),
          CONTROLLER_SET: fc.constantFrom(
            { value: "2026-07-14" },
            { value: "2026-12-25" },
            { value: null },
          ),
          CONTROLLER_CLEAR: fc.constant({}),
          FORM_RESET: fc.constant({}),
          SET_DISABLED: fc.record({ value: fc.boolean() }),
          SET_READONLY: fc.record({ value: fc.boolean() }),
          SET_RTL: fc.record({ value: fc.boolean() }),
          SET_CANCEL_VALUE: fc.constantFrom({ value: null }, { value: "2026-12-25" }),
        },
        sut: createDateInputSut(mode),
      });

      assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
    }
  });
});

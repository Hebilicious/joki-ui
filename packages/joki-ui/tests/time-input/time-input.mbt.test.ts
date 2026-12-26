import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { nextTick, shallowRef } from "vue";

import { createTimeInputController } from "../../src/index.ts";
import ControlledTimeInputMbt from "./fixtures/ControlledTimeInputMbt.vue";
import {
  controlledTimeInput12Model,
  controlledTimeInput24Model,
  uncontrolledTimeInput12Model,
  type TimeSegmentName,
} from "./time-input.model.ts";

interface TimeInputObservation {
  readonly value: string | null;
  readonly rootState: "empty" | "partial" | "filled";
  readonly hour: string;
  readonly minute: string;
  readonly dayPeriod: string | null;
  readonly focused: TimeSegmentName | null;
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

function pad2(n: number | null): string {
  return n === null ? "" : String(n).padStart(2, "0");
}

function createTimeInputSut(mode: "controlled" | "uncontrolled", hourCycle: 12 | 24) {
  const machine =
    hourCycle === 24
      ? controlledTimeInput24Model
      : mode === "controlled"
        ? controlledTimeInput12Model
        : uncontrolledTimeInput12Model;
  const activeNames: readonly TimeSegmentName[] =
    hourCycle === 12 ? ["hour", "minute", "dayPeriod"] : ["hour", "minute"];

  return createSut(machine, {
    create: () => {
      const model = shallowRef<string | null>(null);
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);
      const rtl = shallowRef(false);
      const cancelValue = shallowRef<string | null | undefined>(undefined);
      const controller = createTimeInputController();

      const view = render(
        withProps(ControlledTimeInputMbt, () => ({
          controlled: mode === "controlled",
          modelValue: model.value,
          defaultValue: "09:30",
          hourCycle,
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
      const seg = (type: TimeSegmentName) =>
        view.container.querySelector<HTMLInputElement>(`[role="spinbutton"][data-type="${type}"]`);
      const outside = () => screen.getByTestId("mbt-outside");
      const form = () => view.container.querySelector("form")!;

      const activeSegment = (): HTMLInputElement | null => {
        for (const name of activeNames) {
          const el = seg(name);
          if (el !== null && document.activeElement === el) return el;
        }
        return null;
      };

      return {
        events: {
          FOCUS: async ({ segment }) => {
            const el = seg(segment);
            if (el === null || el.disabled) return;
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
          TYPE_PERIOD: async ({ letter }) => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
            await userEvent.keyboard(letter);
          },
          TYPE_SEPARATOR: async () => {
            const el = activeSegment();
            if (el === null || el.disabled) return;
            await userEvent.keyboard(":");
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
            const canceled = cancelValue.value === "09:30";
            const expected = canceled ? controller.getValue() : "09:30";
            const expectedMinute = expected === null ? "" : expected.slice(3, 5);
            form().reset();
            await waitFor(() => {
              expect(controller.getValue()).toBe(expected);
              if (mode === "controlled") expect(model.value).toBe(expected);
              expect(seg("minute")?.value).toBe(expectedMinute);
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
        read: (): TimeInputObservation => {
          const data = new FormData(form());
          const entry = data.get("time");
          let focused: TimeSegmentName | null = null;
          for (const name of activeNames) {
            const el = seg(name);
            if (el !== null && document.activeElement === el) focused = name;
          }
          const periodEl = seg("dayPeriod");
          return {
            value: controller.getValue(),
            rootState: root().getAttribute("data-state") as "empty" | "partial" | "filled",
            hour: seg("hour")?.value ?? "",
            minute: seg("minute")?.value ?? "",
            dayPeriod: periodEl === null ? null : periodEl.value,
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
    projectModel: (snapshot): TimeInputObservation => {
      const c = snapshot.context;
      const hour = c.bufferSegment === "hour" ? c.bufferText : pad2(c.hour);
      const minute = c.bufferSegment === "minute" ? c.bufferText : pad2(c.minute);
      const dayPeriod =
        c.hourCycle === 12 ? (c.dayPeriod === null ? "" : c.dayPeriod === 1 ? "PM" : "AM") : null;
      const hasAny =
        c.hour !== null ||
        c.minute !== null ||
        (c.hourCycle === 12 && c.dayPeriod !== null) ||
        c.bufferSegment !== null;
      return {
        value: c.value,
        rootState: c.value !== null ? "filled" : hasAny ? "partial" : "empty",
        hour,
        minute,
        dayPeriod,
        focused: c.focused,
        formSubmits: c.disabled ? null : (c.value ?? ""),
      };
    },
  });
}

describe("JokiTimeInput model-based tests", () => {
  test("controlled 12h: covers typing, separator swallowing, AM/PM, step keys, paste, cancel, RTL, and reset", async () => {
    const { coverage } = await testPaths(controlledTimeInput12Model, {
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
          { case: "hour", generate: fc.constant({ segment: "hour" as const }) },
          { case: "minute", generate: fc.constant({ segment: "minute" as const }) },
          { case: "dayPeriod", generate: fc.constant({ segment: "dayPeriod" as const }) },
        ],
        TYPE_DIGIT: [
          { case: "0", generate: fc.constant({ digit: "0" }) },
          { case: "1", generate: fc.constant({ digit: "1" }) },
          { case: "2", generate: fc.constant({ digit: "2" }) },
          { case: "3", generate: fc.constant({ digit: "3" }) },
        ],
        TYPE_PERIOD: [
          { case: "am", generate: fc.constant({ letter: "a" as const }) },
          { case: "pm", generate: fc.constant({ letter: "p" as const }) },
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
          { case: "afternoon", generate: fc.constant({ text: "14:30" }) },
          { case: "midnight", generate: fc.constant({ text: "00:05" }) },
        ],
        CONTROLLER_SET: [{ case: "noon", generate: fc.constant({ value: "12:00" }) }],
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
          { case: "cancel", generate: fc.constant({ value: "14:30" }) },
          { case: "off", generate: fc.constant({ value: null }) },
        ],
      },
      cover: {
        requirements: {
          "typing 2:30p auto-advances, swallows separator, and commits 14:30": [
            ({ event }) => event.type === "FOCUS" && event.segment === "hour",
            ({ event }) => event.type === "TYPE_DIGIT" && event.digit === "2",
            ({ event }) => event.type === "TYPE_SEPARATOR",
            ({ event }) => event.type === "TYPE_DIGIT" && event.digit === "3",
            ({ event }) => event.type === "TYPE_DIGIT" && event.digit === "0",
            ({ event }) => event.type === "TYPE_PERIOD" && event.letter === "p",
          ],
          "partial buffer finishes on Enter and Backspace clears and moves back": [
            ({ event }) => event.type === "FOCUS" && event.segment === "hour",
            ({ event }) => event.type === "TYPE_DIGIT" && event.digit === "1",
            ({ event }) => event.type === "ENTER",
            ({ event }) => event.type === "FOCUS" && event.segment === "minute",
            ({ event }) => event.type === "BACKSPACE",
            ({ event }) => event.type === "BACKSPACE",
          ],
          "paste, step wrap, RTL arrows, cancel, and form reset stay aligned": [
            ({ event }) => event.type === "FOCUS" && event.segment === "hour",
            ({ event }) => event.type === "PASTE" && event.text === "00:05",
            ({ event }) => event.type === "STEP_KEY" && event.key === "ArrowUp",
            ({ event }) => event.type === "SET_RTL" && event.value,
            ({ event }) => event.type === "NAV_KEY" && event.key === "ArrowLeft",
            ({ event }) => event.type === "SET_CANCEL_VALUE" && event.value === "14:30",
            ({ event }) => event.type === "PASTE" && event.text === "14:30",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "readonly and disabled block edits on a focused filled segment": [
            ({ event }) => event.type === "CONTROLLER_SET" && event.value === "12:00",
            ({ event }) => event.type === "FOCUS" && event.segment === "hour",
            ({ event }) => event.type === "SET_READONLY" && event.value,
            ({ event }) => event.type === "STEP_KEY" && event.key === "ArrowUp",
            ({ event }) => event.type === "TYPE_DIGIT" && event.digit === "2",
            ({ event }) => event.type === "SET_READONLY" && !event.value,
            ({ event }) => event.type === "SET_DISABLED" && event.value,
            ({ event }) => event.type === "FOCUS" && event.segment === "hour",
            ({ event }) => event.type === "STEP_KEY" && event.key === "ArrowUp",
          ],
        },
      },
      sut: createTimeInputSut("controlled", 12),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("controlled 12h, uncontrolled 12h, and controlled 24h random interleavings match the oracle", async () => {
    const configs = [
      { mode: "controlled" as const, hourCycle: 12 as const, model: controlledTimeInput12Model },
      { mode: "uncontrolled" as const, hourCycle: 12 as const, model: uncontrolledTimeInput12Model },
      { mode: "controlled" as const, hourCycle: 24 as const, model: controlledTimeInput24Model },
    ];

    for (const { mode, hourCycle, model } of configs) {
      const { coverage } = await propertyTest(model, {
        seed: 2026 + hourCycle,
        numRuns: 10,
        maxCommands: 12,
        events: {
          FOCUS:
            hourCycle === 12
              ? fc.constantFrom(
                  { segment: "hour" as const },
                  { segment: "minute" as const },
                  { segment: "dayPeriod" as const },
                )
              : fc.constantFrom({ segment: "hour" as const }, { segment: "minute" as const }),
          BLUR: fc.constant({}),
          TYPE_DIGIT: fc.constantFrom(
            { digit: "0" },
            { digit: "1" },
            { digit: "2" },
            { digit: "5" },
            { digit: "9" },
          ),
          TYPE_PERIOD: fc.constantFrom({ letter: "a" as const }, { letter: "p" as const }),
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
            { text: "00:05" },
            { text: "12:00" },
            { text: "14:30" },
            { text: "23:59" },
            { text: "25:99" },
          ),
          CONTROLLER_SET: fc.constantFrom(
            { value: "08:15" },
            { value: "14:30" },
            { value: null },
          ),
          CONTROLLER_CLEAR: fc.constant({}),
          FORM_RESET: fc.constant({}),
          SET_DISABLED: fc.record({ value: fc.boolean() }),
          SET_READONLY: fc.record({ value: fc.boolean() }),
          SET_RTL: fc.record({ value: fc.boolean() }),
          SET_CANCEL_VALUE: fc.constantFrom({ value: null }, { value: "14:30" }),
        },
        sut: createTimeInputSut(mode, hourCycle),
      });

      assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
    }
  });
});

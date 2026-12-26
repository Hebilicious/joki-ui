import { cleanup, render, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";
import type { DatePickerValue, ISODate } from "../../src/index.ts";
import DatePickerPlayground from "./fixtures/DatePickerPlayground.vue";
import {
  datePickerModel,
  formatOracleDate,
  MODEL_DAYS,
  MODEL_MAX,
  MODEL_MIN,
  MODEL_PRESET_RANGE,
  MODEL_PRESET_SINGLE,
  MODEL_TEXTS,
  MODEL_TODAY,
  modelTextOf,
  type DatePickerModelInput,
} from "./date-picker.model.ts";

interface DatePickerObservation {
  readonly open: boolean;
  readonly startText: string;
  readonly endText: string | null;
  readonly startInvalid: boolean;
  readonly endInvalid: boolean;
  readonly rootInvalid: boolean;
  readonly submittedStart: string;
  readonly submittedEnd: string | null;
}

afterEach(() => {
  cleanup();
});

function createDatePickerSut(input: DatePickerModelInput, controlled = false) {
  return createSut(datePickerModel, {
    create: async () => {
      const presetValue: DatePickerValue =
        input.mode === "range" ? MODEL_PRESET_RANGE : MODEL_PRESET_SINGLE;
      const view = render(
        withProps(DatePickerPlayground, () => ({
          mode: input.mode,
          initialValue: input.defaultValue ?? undefined,
          controlled,
          controlledOpen: controlled,
          closeOnSelect: input.closeOnSelect,
          today: MODEL_TODAY,
          min: MODEL_MIN,
          max: MODEL_MAX,
          presetValue,
          presetLabel: "Preset",
        })),
      );

      const startInput = () =>
        view.container.querySelector<HTMLInputElement>(
          `input[aria-label="${input.mode === "range" ? "Start date" : "Due date"}"]`,
        )!;
      const endInput = () =>
        view.container.querySelector<HTMLInputElement>('input[aria-label="End date"]');
      const trigger = () =>
        view.container.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
      const clearBtn = () =>
        [...view.container.querySelectorAll<HTMLButtonElement>("button")].find(
          (btn) => btn.textContent?.trim() === "Clear",
        )!;
      const resetBtn = () =>
        view.container.querySelector<HTMLButtonElement>('button[type="reset"]')!;
      const dialog = () => view.container.querySelector<HTMLElement>('[role="dialog"]');
      const activeDay = () =>
        view.container.querySelector<HTMLElement>('[role="dialog"] [role="gridcell"][tabindex="0"]');

      const settleFrame = async () => {
        await Promise.resolve();
        await nextTick();
        await Promise.resolve();
        await nextTick();
      };

      const hiddenStart = shallowRef<HTMLInputElement | null>(null);
      const hiddenEnd = shallowRef<HTMLInputElement | null>(null);
      const syncHiddens = () => {
        hiddenStart.value = view.container.querySelector<HTMLInputElement>(
          `input[type="hidden"][name="${input.mode === "range" ? "start" : "dueDate"}"]`,
        );
        hiddenEnd.value =
          input.mode === "range"
            ? view.container.querySelector<HTMLInputElement>('input[type="hidden"][name="end"]')
            : null;
      };
      syncHiddens();

      return {
        events: {
          TYPE_AND_COMMIT: async ({
            index,
            text,
            via,
          }: {
            readonly index: 0 | 1;
            readonly text: string;
            readonly via: "enter" | "blur";
          }) => {
            const target = input.mode === "range" && index === 1 ? endInput()! : startInput();
            target.focus();
            target.value = text;
            target.dispatchEvent(new Event("input", { bubbles: true }));
            if (via === "enter") {
              target.dispatchEvent(
                new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
              );
            } else {
              target.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
            }
          },
          ALT_ARROW_DOWN: async () => {
            const target = startInput();
            target.focus();
            target.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: "ArrowDown",
                altKey: true,
                bubbles: true,
                cancelable: true,
              }),
            );
          },
          TOGGLE_TRIGGER: async () => {
            trigger().click();
          },
          CLICK_DAY: async ({ date }: { readonly date: ISODate }) => {
            const cell = view.container.querySelector<HTMLElement>(
              `[role="dialog"] [role="gridcell"][data-value="${date}"]:not([data-outside])`,
            );
            cell?.click();
          },
          PRESS_ESCAPE: async () => {
            const target = activeDay() ?? dialog();
            if (target === null) return;
            target.focus();
            target.dispatchEvent(
              new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
            );
          },
          CLICK_OUTSIDE: async () => {
            document.body.dispatchEvent(
              new PointerEvent("pointerdown", {
                bubbles: true,
                cancelable: true,
                pointerType: "mouse",
              }),
            );
          },
          CLICK_PRESET: async () => {
            const btn = [...view.container.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
              (el) => el.textContent?.trim() === "Preset",
            );
            btn?.click();
          },
          CLICK_CLEAR: async () => {
            clearBtn().click();
          },
          RESET_FORM: async () => {
            const expectedStart = controlled
              ? startInput().value
              : input.defaultValue === null
                ? ""
                : Array.isArray(input.defaultValue)
                  ? formatOracleDate(input.defaultValue[0])
                  : formatOracleDate(input.defaultValue);
            const expectedEnd =
              input.mode !== "range"
                ? null
                : controlled
                  ? (endInput()?.value ?? "")
                  : Array.isArray(input.defaultValue)
                    ? formatOracleDate(input.defaultValue[1])
                    : "";
            const expectedClearState = controlled
              ? clearBtn().getAttribute("data-state")
              : input.defaultValue === null
                ? "empty"
                : "filled";
            const expectedStartInvalid = controlled
              ? startInput().getAttribute("aria-invalid")
              : null;
            const expectedEndInvalid =
              input.mode !== "range"
                ? null
                : controlled
                  ? (endInput()?.getAttribute("aria-invalid") ?? null)
                  : null;
            resetBtn().click();
            await waitFor(() => {
              expect(startInput().value).toBe(expectedStart);
              expect(startInput().getAttribute("aria-invalid")).toBe(expectedStartInvalid);
              if (expectedEnd !== null) {
                expect(endInput()?.value).toBe(expectedEnd);
                expect(endInput()?.getAttribute("aria-invalid")).toBe(expectedEndInvalid);
              }
              expect(clearBtn().getAttribute("data-state")).toBe(expectedClearState);
            });
          },
        },
        settle: settleFrame,
        read: (): DatePickerObservation => {
          syncHiddens();
          const root = view.container.querySelector<HTMLElement>(".date-picker-root")!;
          const start = startInput();
          const end = endInput();
          return {
            open: dialog() !== null,
            startText: start.value,
            endText: end ? end.value : null,
            startInvalid: start.getAttribute("aria-invalid") === "true",
            endInvalid: end ? end.getAttribute("aria-invalid") === "true" : false,
            rootInvalid: root.hasAttribute("data-invalid"),
            submittedStart: hiddenStart.value?.value ?? "",
            submittedEnd: input.mode === "range" ? (hiddenEnd.value?.value ?? "") : null,
          };
        },
        dispose: async () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): DatePickerObservation => {
      const ctx = snapshot.context;
      const submittedStart =
        ctx.mode === "range"
          ? ((ctx.value as [ISODate, ISODate] | null)?.[0] ?? "")
          : ((ctx.value as ISODate | null) ?? "");
      const submittedEnd =
        ctx.mode === "range" ? ((ctx.value as [ISODate, ISODate] | null)?.[1] ?? "") : null;
      return {
        open: ctx.open,
        startText: modelTextOf(ctx, 0),
        endText: ctx.mode === "range" ? modelTextOf(ctx, 1) : null,
        startInvalid: ctx.invalid[0],
        endInvalid: ctx.mode === "range" ? ctx.invalid[1] : false,
        rootInvalid: ctx.invalid[0] || (ctx.mode === "range" && ctx.invalid[1]),
        submittedStart,
        submittedEnd,
      };
    },
  });
}

describe("JokiDatePicker model-based tests", () => {
  const events = {
    TYPE_AND_COMMIT: {
      generate: fc.record({
        index: fc.constantFrom(0 as const, 1 as const),
        text: fc.constantFrom(...MODEL_TEXTS),
        via: fc.constantFrom("enter" as const, "blur" as const),
      }),
      offModel: "ignored" as const,
    },
    ALT_ARROW_DOWN: { generate: fc.constant({}), offModel: "ignored" as const },
    TOGGLE_TRIGGER: { generate: fc.constant({}), offModel: "ignored" as const },
    CLICK_DAY: {
      generate: fc.record({ date: fc.constantFrom(...MODEL_DAYS) }),
      offModel: "ignored" as const,
    },
    PRESS_ESCAPE: { generate: fc.constant({}), offModel: "ignored" as const },
    CLICK_OUTSIDE: { generate: fc.constant({}), offModel: "ignored" as const },
    CLICK_PRESET: { generate: fc.constant({}), offModel: "ignored" as const },
    CLICK_CLEAR: { generate: fc.constant({}), offModel: "ignored" as const },
    RESET_FORM: { generate: fc.constant({}), offModel: "ignored" as const },
  };

  test("covers open/close, typing valid & invalid dates, Escape anchor drop vs close, preset, clear, and reset", async () => {
    const input: DatePickerModelInput = {
      mode: "range",
      closeOnSelect: true,
      defaultValue: null,
    };
    const planEvents = {
      ...events,
      TYPE_AND_COMMIT: {
        generate: fc.record({
          index: fc.constant(0 as const),
          text: fc.constantFrom("10/14/2026", "bad-text"),
          via: fc.constant("enter" as const),
        }),
        offModel: "ignored" as const,
      },
      CLICK_DAY: {
        generate: fc.record({ date: fc.constantFrom("2026-10-12" as const, "2026-10-15" as const) }),
        offModel: "ignored" as const,
      },
    };
    const { coverage } = await testPaths(datePickerModel, {
      input,
      events: planEvents,
      serializeState: (snapshot) =>
        JSON.stringify({
          state: snapshot.value,
          hasValue: snapshot.context.value !== null,
          hasAnchor: snapshot.context.anchor !== null,
          invalid: snapshot.context.invalid,
        }),
      cover: {
        requirements: {
          "typing invalid then valid text and resetting form": [
            ({ event }) => event.type === "TYPE_AND_COMMIT" && event.text === "bad-text",
            ({ event }) => event.type === "TYPE_AND_COMMIT" && event.text === "10/14/2026",
            ({ event }) => event.type === "RESET_FORM",
          ],
          "opening via Alt+ArrowDown, starting range, canceling anchor on Escape, closing on second Escape":
            [
              ({ event }) => event.type === "ALT_ARROW_DOWN",
              ({ event }) => event.type === "CLICK_DAY",
              ({ event }) => event.type === "PRESS_ESCAPE",
              ({ event }) => event.type === "PRESS_ESCAPE",
            ],
          "picking preset, clearing, and dismissing outside": [
            ({ event }) => event.type === "TOGGLE_TRIGGER",
            ({ event }) => event.type === "CLICK_PRESET",
            ({ event }) => event.type === "CLICK_CLEAR",
            ({ event }) => event.type === "TOGGLE_TRIGGER",
            ({ event }) => event.type === "CLICK_OUTSIDE",
          ],
        },
      },
      sut: createDatePickerSut(input),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  const cases: readonly (readonly [string, DatePickerModelInput, boolean])[] = [
    [
      "single mode (uncontrolled, closeOnSelect: true)",
      { mode: "single", closeOnSelect: true, defaultValue: "2026-10-16", controlled: false },
      false,
    ],
    [
      "single mode (controlled, closeOnSelect: false)",
      { mode: "single", closeOnSelect: false, defaultValue: null, controlled: true },
      true,
    ],
    [
      "range mode (uncontrolled, closeOnSelect: true)",
      {
        mode: "range",
        closeOnSelect: true,
        defaultValue: ["2026-10-12", "2026-10-15"],
        controlled: false,
      },
      false,
    ],
    [
      "range mode (controlled, closeOnSelect: false)",
      { mode: "range", closeOnSelect: false, defaultValue: null, controlled: true },
      true,
    ],
  ];

  for (const [label, input, controlled] of cases) {
    test(`random interleavings match the model in ${label}`, async () => {
      const { coverage } = await propertyTest(datePickerModel, {
        input,
        seed: 2026,
        numRuns: 15,
        maxCommands: 14,
        events,
        sut: createDatePickerSut(input, controlled),
      });

      assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
    });
  }
});

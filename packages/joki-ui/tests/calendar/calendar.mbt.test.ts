import { cleanup, render, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { afterEach, describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";
import type { CalendarValue, ISODate, ISOMonth } from "../../src/index.ts";
import {
  calendarModel,
  MODEL_DATES,
  MODEL_INITIAL_MONTH,
  MODEL_MAX,
  MODEL_MIN,
  MODEL_NAV_KEYS,
  MODEL_TODAY,
  modelFirstOutsideNext,
  modelShownSelected,
  modelTabStop,
  type CalendarModelInput,
  type ModelNavKey,
} from "./calendar.model.ts";
import CalendarMbtFixture from "./fixtures/CalendarMbtFixture.vue";

interface CalendarObservation {
  readonly month: ISOMonth;
  readonly tabStop: ISODate | null;
  readonly activeDate: ISODate | null;
  readonly selectedInMonth: readonly ISODate[];
  readonly previewing: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

afterEach(() => {
  cleanup();
});

function createCalendarSut(input: CalendarModelInput, controlled = false) {
  return createSut(calendarModel, {
    create: async () => {
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);
      const modelValue = shallowRef<CalendarValue>(input.mode === "multiple" ? [] : null);
      const modelMonth = shallowRef<ISOMonth>(MODEL_INITIAL_MONTH);

      const view = render(
        withProps(CalendarMbtFixture, () => ({
          mode: input.mode,
          modelValue: controlled ? modelValue.value : undefined,
          month: controlled ? modelMonth.value : undefined,
          defaultMonth: controlled ? undefined : MODEL_INITIAL_MONTH,
          min: MODEL_MIN,
          max: MODEL_MAX,
          unavailable: input.weekendUnavailable ? { weekday: [0, 6] } : undefined,
          disabled: disabled.value,
          readonly: readonly.value,
          deselectable: input.deselectable ?? false,
          minDays: input.minDays,
          maxDays: input.maxDays,
          today: MODEL_TODAY,
          "onUpdate:modelValue": (next: CalendarValue) => {
            modelValue.value = next;
          },
          "onUpdate:month": (next: ISOMonth) => {
            modelMonth.value = next;
          },
        })),
      );

      const inMonthDay = (date: ISODate) =>
        view.container.querySelector<HTMLElement>(
          `[role="gridcell"][data-value="${date}"]:not([data-outside])`,
        );

      const activeGridCell = () => {
        const active = document.activeElement;
        return active instanceof HTMLElement &&
          view.container.contains(active) &&
          active.getAttribute("role") === "gridcell"
          ? active
          : null;
      };

      const tabStopCell = () =>
        view.container.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]');

      const sendKey = (key: string) => {
        let target = activeGridCell();
        if (target === null) {
          target = tabStopCell();
          if (target === null) return;
          target.focus();
        }
        target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      };

      return {
        events: {
          CLICK_DAY: async ({ date }: { readonly date: ISODate }) => {
            inMonthDay(date)?.click();
          },
          CLICK_OUTSIDE_NEXT: async () => {
            const firstInMonth = view.container.querySelector<HTMLElement>(
              '[role="gridcell"]:not([data-outside])',
            );
            const month = (firstInMonth?.dataset.value ?? "1970-01-01").slice(0, 7);
            const target = modelFirstOutsideNext(month);
            if (target === null) return;
            view.container
              .querySelector<HTMLElement>(`[role="gridcell"][data-value="${target}"][data-outside]`)
              ?.click();
          },
          HOVER_DAY: async ({ date }: { readonly date: ISODate }) => {
            inMonthDay(date)?.dispatchEvent(
              new PointerEvent("pointerenter", { bubbles: false, pointerType: "mouse" }),
            );
          },
          KEY_NAV: async ({ key }: { readonly key: ModelNavKey }) => {
            sendKey(key);
          },
          KEY_SELECT: async ({ key }: { readonly key: "Enter" | " " }) => {
            sendKey(key);
          },
          KEY_ESCAPE: async () => {
            sendKey("Escape");
          },
          CLICK_NEXT: async () => {
            const btn = view.container.querySelector<HTMLButtonElement>(
              'button[aria-label="Next month"]',
            );
            if (!btn || btn.getAttribute("aria-disabled") === "true") return;
            btn.focus();
            btn.click();
          },
          CLICK_PREV: async () => {
            const btn = view.container.querySelector<HTMLButtonElement>(
              'button[aria-label="Previous month"]',
            );
            if (!btn || btn.getAttribute("aria-disabled") === "true") return;
            btn.focus();
            btn.click();
          },
          TOGGLE_DISABLED: async () => {
            disabled.value = !disabled.value;
            if (disabled.value && activeGridCell() !== null) {
              activeGridCell()?.blur();
            }
          },
          TOGGLE_READONLY: async () => {
            readonly.value = !readonly.value;
          },
        },
        settle: async () => {
          await Promise.resolve();
          await nextTick();
          await Promise.resolve();
          await nextTick();
        },
        read: (): CalendarObservation => {
          const root = view.container.querySelector<HTMLElement>(".calendar-mbt")!;
          const firstInMonth = view.container.querySelector<HTMLElement>(
            '[role="gridcell"]:not([data-outside])',
          );
          const month = (firstInMonth?.dataset.value ?? "1970-01-01").slice(0, 7);
          const stop = tabStopCell();
          const active = activeGridCell();
          const selectedInMonth = [
            ...view.container.querySelectorAll<HTMLElement>(
              '[role="gridcell"][aria-selected="true"]:not([data-outside])',
            ),
          ].map((el) => el.dataset.value ?? "");
          const previewing =
            view.container.querySelector('[role="gridcell"][data-preview]') !== null;
          return {
            month,
            tabStop: stop?.dataset.value ?? null,
            activeDate: active?.dataset.value ?? null,
            selectedInMonth,
            previewing,
            disabled: root.hasAttribute("data-disabled"),
            readonly: root.hasAttribute("data-readonly"),
          };
        },
        dispose: async () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): CalendarObservation => {
      const ctx = snapshot.context;
      const stop = modelTabStop(ctx);
      return {
        month: ctx.month,
        tabStop: stop,
        activeDate: ctx.gridHasFocus ? stop : null,
        selectedInMonth: modelShownSelected(ctx),
        previewing: ctx.mode === "range" && ctx.anchor !== null && modelShownSelected(ctx).length > 0,
        disabled: ctx.disabled,
        readonly: ctx.readonly,
      };
    },
  });
}

describe("JokiCalendar model-based tests", () => {
  const dateArb = fc.constantFrom(...MODEL_DATES);
  const navKeyArb = fc.constantFrom(...MODEL_NAV_KEYS);
  const selectKeyArb = fc.constantFrom("Enter" as const, " " as const);

  const events = {
    CLICK_DAY: { generate: fc.record({ date: dateArb }), offModel: "ignored" as const },
    CLICK_OUTSIDE_NEXT: { generate: fc.constant({}), offModel: "ignored" as const },
    HOVER_DAY: { generate: fc.record({ date: dateArb }), offModel: "ignored" as const },
    KEY_NAV: { generate: fc.record({ key: navKeyArb }), offModel: "ignored" as const },
    KEY_SELECT: { generate: fc.record({ key: selectKeyArb }), offModel: "ignored" as const },
    KEY_ESCAPE: { generate: fc.constant({}), offModel: "ignored" as const },
    CLICK_NEXT: { generate: fc.constant({}), offModel: "ignored" as const },
    CLICK_PREV: { generate: fc.constant({}), offModel: "ignored" as const },
    TOGGLE_DISABLED: { generate: fc.constant({}), offModel: "ignored" as const },
    TOGGLE_READONLY: { generate: fc.constant({}), offModel: "ignored" as const },
  };

  test("covers range selection, hover preview, Escape anchor drop, outside-day turns, bounds, disabled, and readonly", async () => {
    const input: CalendarModelInput = {
      mode: "range",
      minDays: 2,
      maxDays: 5,
      weekendUnavailable: true,
    };
    const planEvents = {
      CLICK_DAY: {
        generate: fc.record({ date: fc.constantFrom("2026-10-12" as const, "2026-10-15" as const) }),
        offModel: "ignored" as const,
      },
      CLICK_OUTSIDE_NEXT: { generate: fc.constant({}), offModel: "ignored" as const },
      HOVER_DAY: {
        generate: fc.record({ date: fc.constant("2026-10-15" as const) }),
        offModel: "ignored" as const,
      },
      KEY_NAV: {
        generate: fc.record({ key: fc.constantFrom("ArrowRight" as const, "PageDown" as const) }),
        offModel: "ignored" as const,
      },
      KEY_SELECT: {
        generate: fc.record({ key: fc.constant("Enter" as const) }),
        offModel: "ignored" as const,
      },
      KEY_ESCAPE: { generate: fc.constant({}), offModel: "ignored" as const },
      CLICK_NEXT: { generate: fc.constant({}), offModel: "ignored" as const },
      CLICK_PREV: { generate: fc.constant({}), offModel: "ignored" as const },
      TOGGLE_DISABLED: { generate: fc.constant({}), offModel: "ignored" as const },
      TOGGLE_READONLY: { generate: fc.constant({}), offModel: "ignored" as const },
    };
    const { coverage } = await testPaths(calendarModel, {
      input,
      events: planEvents,
      serializeState: (snapshot) =>
        JSON.stringify({
          state: snapshot.value,
          month: snapshot.context.month,
          hasValue: snapshot.context.value !== null,
          anchor: snapshot.context.anchor !== null,
          disabled: snapshot.context.disabled,
          readonly: snapshot.context.readonly,
        }),
      cover: {
        requirements: {
          "range starts, previews on hover, and drops anchor on Escape": [
            ({ event }) => event.type === "CLICK_DAY",
            ({ event }) => event.type === "HOVER_DAY",
            ({ event }) => event.type === "KEY_ESCAPE",
          ],
          "keyboard navigation and outside-day click cross months while preserving focus": [
            ({ event }) => event.type === "KEY_NAV",
            ({ event }) => event.type === "KEY_SELECT",
            ({ event }) => event.type === "CLICK_OUTSIDE_NEXT",
            ({ event }) => event.type === "CLICK_PREV",
            ({ event }) => event.type === "CLICK_NEXT",
          ],
          "disabled and readonly block selection": [
            ({ event }) => event.type === "TOGGLE_DISABLED",
            ({ event }) => event.type === "CLICK_DAY",
            ({ event }) => event.type === "TOGGLE_DISABLED",
            ({ event }) => event.type === "TOGGLE_READONLY",
            ({ event }) => event.type === "KEY_SELECT",
          ],
        },
      },
      sut: createCalendarSut(input),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  for (const [label, input, controlled] of [
    ["single mode (deselectable, uncontrolled)", { mode: "single", deselectable: true, weekendUnavailable: true }, false],
    ["multiple mode (controlled v-model)", { mode: "multiple", weekendUnavailable: true }, true],
    ["range mode (minDays/maxDays, controlled v-model)", { mode: "range", minDays: 2, maxDays: 6 }, true],
  ] as const) {
    test(`random interleavings match the model in ${label}`, async () => {
      const { coverage } = await propertyTest(calendarModel, {
        input,
        seed: 2026,
        numRuns: 15,
        maxCommands: 14,
        events,
        sut: createCalendarSut(input, controlled),
      });

      assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
    });
  }
});

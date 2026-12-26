import { setup, types } from "xstate";
import {
  shortDate,
  type DatePickerMode,
  type DatePickerValue,
} from "../../src/date-picker/date-picker-context.ts";
import { parseDate, type ISODate } from "../../src/shared/date/index.ts";

export const MODEL_TODAY: ISODate = "2026-10-16";
export const MODEL_MIN: ISODate = "2026-10-10";
export const MODEL_MAX: ISODate = "2026-10-25";
export const MODEL_PRESET_SINGLE: ISODate = "2026-10-22";
export const MODEL_PRESET_RANGE: [ISODate, ISODate] = ["2026-10-12", "2026-10-15"];
export const MODEL_DAYS: readonly ISODate[] = [
  "2026-10-12",
  "2026-10-15",
  "2026-10-18",
  "2026-10-22",
];
export const MODEL_TEXTS: readonly string[] = [
  "10/14/2026",
  "10/20/2026",
  "10/28/2026",
  "bad-text",
  "",
];

export interface DatePickerModelInput {
  readonly mode: DatePickerMode;
  readonly closeOnSelect: boolean;
  readonly defaultValue: DatePickerValue;
  readonly controlled?: boolean;
}

export interface DatePickerModelContext {
  readonly mode: DatePickerMode;
  readonly closeOnSelect: boolean;
  readonly controlled: boolean;
  readonly initialValue: DatePickerValue;
  readonly value: DatePickerValue;
  readonly anchor: ISODate | null;
  readonly open: boolean;
  readonly drafts: readonly [string | null, string | null];
  readonly invalid: readonly [boolean, boolean];
}

function isBlocked(date: ISODate): boolean {
  return date < MODEL_MIN || date > MODEL_MAX;
}

function parseModelText(text: string): ISODate | null | undefined {
  if (text.trim() === "") return null;
  return parseDate(text, "en-US", { referenceDate: MODEL_TODAY });
}

export function modelDateAt(ctx: DatePickerModelContext, index: 0 | 1): ISODate | null {
  if (ctx.mode !== "range") {
    return index === 0 ? (ctx.value as ISODate | null) : null;
  }
  if (ctx.anchor !== null) {
    return index === 0 ? ctx.anchor : null;
  }
  const range = ctx.value as [ISODate, ISODate] | null;
  return range?.[index] ?? null;
}

export function modelTextOf(ctx: DatePickerModelContext, index: 0 | 1): string {
  const draft = ctx.drafts[index];
  if (draft !== null) return draft;
  const date = modelDateAt(ctx, index);
  return date !== null ? shortDate(date, "en-US") : "";
}

function applyCommit(ctx: DatePickerModelContext, index: 0 | 1): DatePickerModelContext {
  const draft = ctx.drafts[index];
  if (draft === null) return ctx;
  const parsed = parseModelText(draft);
  if (parsed === undefined || (parsed !== null && isBlocked(parsed))) {
    const nextInvalid: [boolean, boolean] = [ctx.invalid[0], ctx.invalid[1]];
    nextInvalid[index] = true;
    return { ...ctx, invalid: nextInvalid };
  }

  if (ctx.mode !== "range") {
    return {
      ...ctx,
      value: parsed,
      anchor: null,
      drafts: [null, null],
      invalid: [false, false],
    };
  }

  const otherIndex: 0 | 1 = index === 0 ? 1 : 0;
  const otherDraft = ctx.drafts[otherIndex];
  const otherParsed = otherDraft === null ? modelDateAt(ctx, otherIndex) : parseModelText(otherDraft);
  const start = index === 0 ? parsed : otherParsed;
  const end = index === 1 ? parsed : otherParsed;

  if (start !== null && start !== undefined && end !== null && end !== undefined) {
    if (start > end) {
      const nextInvalid: [boolean, boolean] = [ctx.invalid[0], ctx.invalid[1]];
      nextInvalid[index] = true;
      return { ...ctx, invalid: nextInvalid };
    }
    return {
      ...ctx,
      value: [start, end],
      anchor: null,
      drafts: [null, null],
      invalid: [false, false],
    };
  }

  if (start === null && end === null) {
    return {
      ...ctx,
      value: null,
      anchor: null,
      drafts: [null, null],
      invalid: [false, false],
    };
  }

  const nextStartDraft =
    start !== null && start !== undefined
      ? shortDate(start, "en-US")
      : start === null
        ? ""
        : ctx.drafts[0];
  const nextEndDraft =
    end !== null && end !== undefined
      ? shortDate(end, "en-US")
      : end === null
        ? ""
        : ctx.drafts[1];
  const nextInvalid: [boolean, boolean] = [false, false];
  nextInvalid[otherIndex] =
    otherParsed === undefined || (otherParsed !== null && isBlocked(otherParsed));
  return {
    ...ctx,
    value: null,
    anchor: start !== null && start !== undefined ? start : null,
    drafts: [nextStartDraft, nextEndDraft],
    invalid: nextInvalid,
  };
}

function applyPickDay(ctx: DatePickerModelContext, date: ISODate): DatePickerModelContext {
  if (!ctx.open || isBlocked(date)) return ctx;
  if (ctx.mode === "single") {
    return {
      ...ctx,
      value: date,
      anchor: null,
      drafts: [null, null],
      invalid: [false, false],
      open: ctx.closeOnSelect ? false : ctx.open,
    };
  }
  if (ctx.anchor === null) {
    return { ...ctx, anchor: date };
  }
  const range: [ISODate, ISODate] = date < ctx.anchor ? [date, ctx.anchor] : [ctx.anchor, date];
  return {
    ...ctx,
    value: range,
    anchor: null,
    drafts: [null, null],
    invalid: [false, false],
    open: ctx.closeOnSelect ? false : ctx.open,
  };
}

export const datePickerModel = setup({
  schemas: {
    input: types<DatePickerModelInput>(),
    context: types<DatePickerModelContext>(),
    events: {
      TYPE_AND_COMMIT: types<{
        readonly index: 0 | 1;
        readonly text: string;
        readonly via: "enter" | "blur";
      }>(),
      ALT_ARROW_DOWN: types<{}>(),
      TOGGLE_TRIGGER: types<{}>(),
      CLICK_DAY: types<{ readonly date: ISODate }>(),
      PRESS_ESCAPE: types<{}>(),
      CLICK_OUTSIDE: types<{}>(),
      CLICK_PRESET: types<{}>(),
      CLICK_CLEAR: types<{}>(),
      RESET_FORM: types<{}>(),
    },
  },
}).createMachine({
  id: "datePickerModel" as const,
  initial: "closed",
  context: ({ input }) => ({
    mode: input.mode,
    closeOnSelect: input.closeOnSelect,
    controlled: input.controlled ?? false,
    initialValue: input.defaultValue,
    value: input.defaultValue,
    anchor: null,
    open: false,
    drafts: [null, null],
    invalid: [false, false],
  }),
  states: {
    closed: {
      on: {
        TYPE_AND_COMMIT: ({ context, event }) => {
          const index: 0 | 1 = context.mode === "range" ? event.index : 0;
          const drafts: [string | null, string | null] = [context.drafts[0], context.drafts[1]];
          drafts[index] = event.text;
          return { context: applyCommit({ ...context, drafts }, index) };
        },
        ALT_ARROW_DOWN: ({ context }) => ({
          target: "open",
          context: { ...context, open: true },
        }),
        TOGGLE_TRIGGER: ({ context }) => ({
          target: "open",
          context: { ...context, open: true },
        }),
        CLICK_CLEAR: ({ context }) => ({
          context: {
            ...context,
            value: null,
            anchor: null,
            drafts: [null, null],
            invalid: [false, false],
          },
        }),
        RESET_FORM: ({ context }) =>
          context.controlled
            ? {}
            : {
                context: {
                  ...context,
                  value: context.initialValue,
                  anchor: null,
                  drafts: [null, null],
                  invalid: [false, false],
                },
              },
      },
    },
    open: {
      on: {
        TYPE_AND_COMMIT: ({ context, event }) => {
          const index: 0 | 1 = context.mode === "range" ? event.index : 0;
          const drafts: [string | null, string | null] = [context.drafts[0], context.drafts[1]];
          drafts[index] = event.text;
          return { context: applyCommit({ ...context, drafts }, index) };
        },
        TOGGLE_TRIGGER: ({ context }) => ({
          target: "closed",
          context: { ...context, open: false },
        }),
        CLICK_OUTSIDE: ({ context }) => ({
          target: "closed",
          context: { ...context, open: false },
        }),
        PRESS_ESCAPE: ({ context }) => {
          if (context.mode === "range" && context.anchor !== null) {
            return { context: { ...context, anchor: null } };
          }
          return {
            target: "closed",
            context: { ...context, open: false },
          };
        },
        CLICK_DAY: ({ context, event }) => {
          const next = applyPickDay(context, event.date);
          return next.open ? { context: next } : { target: "closed", context: next };
        },
        CLICK_PRESET: ({ context }) => {
          const preset: DatePickerValue =
            context.mode === "range" ? MODEL_PRESET_RANGE : MODEL_PRESET_SINGLE;
          const nextOpen = context.closeOnSelect ? false : true;
          const next: DatePickerModelContext = {
            ...context,
            value: preset,
            anchor: null,
            drafts: [null, null],
            invalid: [false, false],
            open: nextOpen,
          };
          return nextOpen ? { context: next } : { target: "closed", context: next };
        },
        CLICK_CLEAR: ({ context }) => ({
          context: {
            ...context,
            value: null,
            anchor: null,
            drafts: [null, null],
            invalid: [false, false],
          },
        }),
        RESET_FORM: ({ context }) =>
          context.controlled
            ? {}
            : {
                context: {
                  ...context,
                  value: context.initialValue,
                  anchor: null,
                  drafts: [null, null],
                  invalid: [false, false],
                },
              },
      },
    },
  },
});

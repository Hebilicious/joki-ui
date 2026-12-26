import { setup, types } from "xstate";
import {
  addDays,
  addMonthsTo,
  clampDate,
  monthOf,
  weekday,
  type ISODate,
  type ISOMonth,
} from "../../src/shared/date/index.ts";
import {
  moveDate,
  pressRange,
  rangeTo,
  visibleRange,
  type CalendarMode,
  type CalendarValue,
} from "../../src/calendar/calendar-model.ts";

export const MODEL_MIN: ISODate = "2026-09-25";
export const MODEL_MAX: ISODate = "2026-11-10";
export const MODEL_TODAY: ISODate = "2026-10-16";
export const MODEL_INITIAL_MONTH: ISOMonth = "2026-10";

export const MODEL_DATES: readonly ISODate[] = [
  "2026-10-01",
  "2026-10-12",
  "2026-10-15",
  "2026-10-16",
  "2026-10-17",
  "2026-10-19",
  "2026-10-31",
];

export const MODEL_NAV_KEYS = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
] as const;

export type ModelNavKey = (typeof MODEL_NAV_KEYS)[number];

export interface CalendarModelInput {
  readonly mode: CalendarMode;
  readonly minDays?: number | undefined;
  readonly maxDays?: number | undefined;
  readonly deselectable?: boolean | undefined;
  readonly weekendUnavailable?: boolean | undefined;
}

export interface CalendarModelContext {
  readonly mode: CalendarMode;
  readonly value: CalendarValue;
  readonly month: ISOMonth;
  readonly focused: ISODate | null;
  readonly anchor: ISODate | null;
  readonly hover: ISODate | null;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly deselectable: boolean;
  readonly minDays: number | undefined;
  readonly maxDays: number | undefined;
  readonly weekendUnavailable: boolean;
}

function isUnavailable(ctx: CalendarModelContext, date: ISODate): boolean {
  if (!ctx.weekendUnavailable) return false;
  const day = weekday(date);
  return day === 0 || day === 6;
}

function isOutOfBounds(date: ISODate): boolean {
  return date < MODEL_MIN || date > MODEL_MAX;
}

function isBlocked(ctx: CalendarModelContext, date: ISODate): boolean {
  return isOutOfBounds(date) || isUnavailable(ctx, date);
}

function rangeRulesOf(ctx: CalendarModelContext) {
  return {
    minDays: ctx.minDays,
    maxDays: ctx.maxDays,
    allowUnavailable: false,
    isUnavailable: (date: ISODate) => isUnavailable(ctx, date),
  };
}

export function modelPreferredDate(ctx: CalendarModelContext): ISODate {
  const { start, end } = visibleRange(ctx.month, 1);
  const shows = (date: ISODate) => date >= start && date <= end && !isBlocked(ctx, date);
  const selected =
    typeof ctx.value === "string"
      ? [ctx.value]
      : Array.isArray(ctx.value)
        ? ctx.value
        : [];
  const fromSelection = selected.find(shows);
  if (fromSelection !== undefined) return fromSelection;
  if (shows(MODEL_TODAY)) return MODEL_TODAY;
  const first = clampDate(start, MODEL_MIN, MODEL_MAX);
  for (let day = first; day <= end; day = addDays(day, 1)) {
    if (!isBlocked(ctx, day)) return day;
  }
  return first;
}

export function modelTabStop(ctx: CalendarModelContext): ISODate | null {
  if (ctx.disabled) return null;
  const { start, end } = visibleRange(ctx.month, 1);
  if (ctx.focused !== null && ctx.focused >= start && ctx.focused <= end && !isOutOfBounds(ctx.focused)) {
    return ctx.focused;
  }
  return modelPreferredDate(ctx);
}

export function modelShownSelected(ctx: CalendarModelContext): ISODate[] {
  const { start, end } = visibleRange(ctx.month, 1);
  const inMonth = (date: ISODate) => date >= start && date <= end;
  if (ctx.mode === "range") {
    let range: readonly [ISODate, ISODate] | null = null;
    if (ctx.anchor !== null) {
      const preview =
        ctx.hover === null ? null : rangeTo(ctx.anchor, ctx.hover, rangeRulesOf(ctx));
      range = preview ?? [ctx.anchor, ctx.anchor];
    } else if (Array.isArray(ctx.value) && ctx.value.length === 2) {
      range = [ctx.value[0]!, ctx.value[1]!];
    }
    if (range === null) return [];
    const result: ISODate[] = [];
    for (let day = range[0]; day <= range[1]; day = addDays(day, 1)) {
      if (inMonth(day)) result.push(day);
    }
    return result;
  }
  if (ctx.mode === "multiple") {
    return (ctx.value as ISODate[]).filter(inMonth);
  }
  return typeof ctx.value === "string" && inMonth(ctx.value) ? [ctx.value] : [];
}

function applyPick(ctx: CalendarModelContext, date: ISODate): CalendarModelContext {
  if (ctx.disabled || ctx.readonly || isBlocked(ctx, date)) return ctx;
  if (ctx.mode === "multiple") {
    const current = ctx.value as ISODate[];
    const next = current.includes(date)
      ? current.filter((item) => item !== date)
      : [...current, date].sort();
    return { ...ctx, value: next };
  }
  if (ctx.mode === "range") {
    const pressed = pressRange(ctx.anchor, date, rangeRulesOf(ctx));
    return {
      ...ctx,
      anchor: pressed.anchor,
      hover: pressed.anchor === null ? null : date,
      value: pressed.value ?? ctx.value,
    };
  }
  if (ctx.deselectable && ctx.value === date) {
    return { ...ctx, value: null };
  }
  return { ...ctx, value: date };
}

function stateTarget(ctx: CalendarModelContext) {
  if (ctx.disabled) return ".disabled" as const;
  return ctx.anchor !== null ? (".pickingRange" as const) : (".idle" as const);
}

export const calendarModel = setup({
  schemas: {
    input: types<CalendarModelInput>(),
    context: types<CalendarModelContext>(),
    events: {
      CLICK_DAY: types<{ readonly date: ISODate }>(),
      HOVER_DAY: types<{ readonly date: ISODate }>(),
      KEY_NAV: types<{ readonly key: ModelNavKey }>(),
      KEY_SELECT: types<{ readonly key: "Enter" | " " }>(),
      KEY_ESCAPE: types<{}>(),
      CLICK_NEXT: types<{}>(),
      CLICK_PREV: types<{}>(),
      TOGGLE_DISABLED: types<{}>(),
      TOGGLE_READONLY: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiCalendarWidget" as const,
  initial: "idle",
  context: ({ input }) => ({
    mode: input.mode,
    value: input.mode === "multiple" ? [] : null,
    month: MODEL_INITIAL_MONTH,
    focused: null,
    anchor: null,
    hover: null,
    disabled: false,
    readonly: false,
    deselectable: input.deselectable ?? false,
    minDays: input.minDays,
    maxDays: input.maxDays,
    weekendUnavailable: input.weekendUnavailable ?? false,
  }),
  on: {
    CLICK_DAY: ({ context, event }) => {
      if (context.disabled) return {};
      const { start, end } = visibleRange(context.month, 1);
      const outside = event.date < start || event.date > end;
      if (outside) return {};
      let next = applyPick(context, event.date);
      if (!isOutOfBounds(event.date)) {
        next = { ...next, focused: event.date };
      }
      return { target: stateTarget(next), context: next };
    },
    HOVER_DAY: ({ context, event }) => {
      if (context.disabled || context.anchor === null) return {};
      const { start, end } = visibleRange(context.month, 1);
      if (event.date < start || event.date > end) return {};
      return { context: { ...context, hover: event.date } };
    },
    KEY_NAV: ({ context, event }) => {
      if (context.disabled) return {};
      const from = modelTabStop(context);
      if (from === null) return {};
      const to = moveDate({ key: event.key }, from, {
        rtl: false,
        weekStartsOn: 0,
        min: MODEL_MIN,
        max: MODEL_MAX,
      });
      if (to === undefined) return {};
      const nextMonth = monthOf(to);
      const next: CalendarModelContext = {
        ...context,
        focused: to,
        month: nextMonth,
        hover: context.anchor !== null && to !== from ? to : context.hover,
      };
      return { target: stateTarget(next), context: next };
    },
    KEY_SELECT: ({ context }) => {
      if (context.disabled) return {};
      const current = modelTabStop(context);
      if (current === null) return {};
      const next = applyPick({ ...context, focused: current }, current);
      return { target: stateTarget(next), context: next };
    },
    KEY_ESCAPE: ({ context }) => {
      if (context.disabled || context.anchor === null) return {};
      const next: CalendarModelContext = { ...context, anchor: null, hover: null };
      return { target: stateTarget(next), context: next };
    },
    CLICK_NEXT: ({ context }) => {
      if (context.disabled || monthOf(MODEL_MAX) <= context.month) return {};
      const nextMonth = addMonthsTo(context.month, 1);
      const next: CalendarModelContext = { ...context, month: nextMonth, focused: null };
      return { target: stateTarget(next), context: next };
    },
    CLICK_PREV: ({ context }) => {
      if (context.disabled || monthOf(MODEL_MIN) >= context.month) return {};
      const nextMonth = addMonthsTo(context.month, -1);
      const next: CalendarModelContext = { ...context, month: nextMonth, focused: null };
      return { target: stateTarget(next), context: next };
    },
    TOGGLE_DISABLED: ({ context }) => {
      const next: CalendarModelContext = { ...context, disabled: !context.disabled };
      return { target: stateTarget(next), context: next };
    },
    TOGGLE_READONLY: ({ context }) => {
      const next: CalendarModelContext = { ...context, readonly: !context.readonly };
      return { target: stateTarget(next), context: next };
    },
  },
  states: {
    idle: {},
    pickingRange: {},
    disabled: {},
  },
});

import { setup, types } from "xstate";
import type { CalendarMode, CalendarValue, ISODate, ISOMonth } from "../../src/index.ts";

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
  readonly gridHasFocus: boolean;
  readonly anchor: ISODate | null;
  readonly hover: ISODate | null;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly deselectable: boolean;
  readonly minDays: number | undefined;
  readonly maxDays: number | undefined;
  readonly weekendUnavailable: boolean;
}

// Independent oracle date arithmetic via standard JS Date.UTC (never imports production calendar/date code).
function parseUtc(iso: ISODate): Date {
  const [y = 2026, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtc(date: Date): ISODate {
  const y = String(date.getUTCFullYear()).padStart(4, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function oracleAddDays(iso: ISODate, delta: number): ISODate {
  const d = parseUtc(iso);
  d.setUTCDate(d.getUTCDate() + delta);
  return formatUtc(d);
}

function oracleAddMonths(iso: ISODate, delta: number): ISODate {
  const [y = 2026, m = 1, day = 1] = iso.split("-").map(Number);
  const total = y * 12 + (m - 1) + delta;
  const nextY = Math.floor(total / 12);
  const nextM = total - nextY * 12 + 1;
  const maxDay = new Date(Date.UTC(nextY, nextM, 0)).getUTCDate();
  return `${String(nextY).padStart(4, "0")}-${String(nextM).padStart(2, "0")}-${String(Math.min(day, maxDay)).padStart(2, "0")}`;
}

function oracleMonthStart(month: ISOMonth): ISODate {
  return `${month}-01`;
}

function oracleMonthEnd(month: ISOMonth): ISODate {
  const [y = 2026, m = 1] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${String(lastDay).padStart(2, "0")}`;
}

function oracleAddMonthStr(month: ISOMonth, delta: number): ISOMonth {
  return oracleAddMonths(`${month}-01`, delta).slice(0, 7);
}

function oracleWeekday(iso: ISODate): number {
  return parseUtc(iso).getUTCDay();
}

function oracleDaysBetween(a: ISODate, b: ISODate): number {
  return Math.round((parseUtc(b).getTime() - parseUtc(a).getTime()) / 86_400_000);
}

function oracleClamp(iso: ISODate): ISODate {
  if (iso < MODEL_MIN) return MODEL_MIN;
  if (iso > MODEL_MAX) return MODEL_MAX;
  return iso;
}

function oracleMoveKey(key: ModelNavKey, from: ISODate): ISODate {
  switch (key) {
    case "ArrowLeft":
      return oracleClamp(oracleAddDays(from, -1));
    case "ArrowRight":
      return oracleClamp(oracleAddDays(from, 1));
    case "ArrowUp":
      return oracleClamp(oracleAddDays(from, -7));
    case "ArrowDown":
      return oracleClamp(oracleAddDays(from, 7));
    case "Home":
      return oracleClamp(oracleAddDays(from, -oracleWeekday(from)));
    case "End":
      return oracleClamp(oracleAddDays(from, 6 - oracleWeekday(from)));
    case "PageUp":
      return oracleClamp(oracleAddMonths(from, -1));
    case "PageDown":
      return oracleClamp(oracleAddMonths(from, 1));
  }
}

function isUnavailable(ctx: CalendarModelContext, date: ISODate): boolean {
  if (!ctx.weekendUnavailable) return false;
  const day = oracleWeekday(date);
  return day === 0 || day === 6;
}

function isOutOfBounds(date: ISODate): boolean {
  return date < MODEL_MIN || date > MODEL_MAX;
}

function isBlocked(ctx: CalendarModelContext, date: ISODate): boolean {
  return isOutOfBounds(date) || isUnavailable(ctx, date);
}

function oracleRangeTo(
  ctx: CalendarModelContext,
  anchor: ISODate,
  target: ISODate,
): [ISODate, ISODate] | null {
  const [start, end]: [ISODate, ISODate] = target < anchor ? [target, anchor] : [anchor, target];
  const span = oracleDaysBetween(start, end);
  const length = span + 1;
  if (ctx.minDays !== undefined && length < ctx.minDays) return null;
  if (ctx.maxDays !== undefined && length > ctx.maxDays) return null;
  for (let i = 0; i <= span; i += 1) {
    if (isUnavailable(ctx, oracleAddDays(start, i))) return null;
  }
  return [start, end];
}

export function modelFirstOutsideNext(month: ISOMonth): ISODate | null {
  const end = oracleMonthEnd(month);
  return oracleWeekday(end) === 6 ? null : oracleAddDays(end, 1);
}

export function modelPreferredDate(ctx: CalendarModelContext): ISODate {
  const start = oracleMonthStart(ctx.month);
  const end = oracleMonthEnd(ctx.month);
  const shows = (date: ISODate) => date >= start && date <= end && !isBlocked(ctx, date);
  const selected =
    typeof ctx.value === "string" ? [ctx.value] : Array.isArray(ctx.value) ? ctx.value : [];
  const fromSelection = selected.find(shows);
  if (fromSelection !== undefined) return fromSelection;
  if (shows(MODEL_TODAY)) return MODEL_TODAY;
  const first = oracleClamp(start);
  const span = oracleDaysBetween(first, end);
  for (let i = 0; i <= span; i += 1) {
    const day = oracleAddDays(first, i);
    if (!isBlocked(ctx, day)) return day;
  }
  return first;
}

export function modelTabStop(ctx: CalendarModelContext): ISODate | null {
  if (ctx.disabled) return null;
  const start = oracleMonthStart(ctx.month);
  const end = oracleMonthEnd(ctx.month);
  if (ctx.focused !== null && ctx.focused >= start && ctx.focused <= end && !isOutOfBounds(ctx.focused)) {
    return ctx.focused;
  }
  return modelPreferredDate(ctx);
}

export function modelShownSelected(ctx: CalendarModelContext): ISODate[] {
  const start = oracleMonthStart(ctx.month);
  const end = oracleMonthEnd(ctx.month);
  const inMonth = (date: ISODate) => date >= start && date <= end;
  if (ctx.mode === "range") {
    let range: readonly [ISODate, ISODate] | null = null;
    if (ctx.anchor !== null) {
      const preview = ctx.hover === null ? null : oracleRangeTo(ctx, ctx.anchor, ctx.hover);
      range = preview ?? [ctx.anchor, ctx.anchor];
    } else if (Array.isArray(ctx.value) && ctx.value.length === 2) {
      range = [ctx.value[0]!, ctx.value[1]!];
    }
    if (range === null) return [];
    const span = oracleDaysBetween(range[0], range[1]);
    const result: ISODate[] = [];
    for (let i = 0; i <= span; i += 1) {
      const day = oracleAddDays(range[0], i);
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
    if (ctx.anchor === null) {
      return { ...ctx, anchor: date, hover: date };
    }
    const completed = oracleRangeTo(ctx, ctx.anchor, date);
    return completed !== null
      ? { ...ctx, anchor: null, hover: null, value: completed }
      : { ...ctx, hover: date };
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
      CLICK_OUTSIDE_NEXT: types<{}>(),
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
    gridHasFocus: false,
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
      const start = oracleMonthStart(context.month);
      const end = oracleMonthEnd(context.month);
      if (event.date < start || event.date > end) return {};
      let next = applyPick(context, event.date);
      if (!isOutOfBounds(event.date)) {
        next = { ...next, focused: event.date, gridHasFocus: true };
      }
      return { target: stateTarget(next), context: next };
    },
    CLICK_OUTSIDE_NEXT: ({ context }) => {
      if (context.disabled) return {};
      const target = modelFirstOutsideNext(context.month);
      if (target === null) return {};
      let next = applyPick(context, target);
      if (!isOutOfBounds(target)) {
        next = {
          ...next,
          month: target.slice(0, 7),
          focused: target,
          gridHasFocus: true,
        };
      }
      return { target: stateTarget(next), context: next };
    },
    HOVER_DAY: ({ context, event }) => {
      if (context.disabled || context.anchor === null) return {};
      const start = oracleMonthStart(context.month);
      const end = oracleMonthEnd(context.month);
      if (event.date < start || event.date > end) return {};
      return { context: { ...context, hover: event.date } };
    },
    KEY_NAV: ({ context, event }) => {
      if (context.disabled) return {};
      const from = modelTabStop(context);
      if (from === null) return {};
      const to = oracleMoveKey(event.key, from);
      const next: CalendarModelContext = {
        ...context,
        focused: to,
        gridHasFocus: true,
        month: to.slice(0, 7),
        hover: context.anchor !== null && to !== from ? to : context.hover,
      };
      return { target: stateTarget(next), context: next };
    },
    KEY_SELECT: ({ context }) => {
      if (context.disabled) return {};
      const current = modelTabStop(context);
      if (current === null) return {};
      const next = applyPick({ ...context, focused: current, gridHasFocus: true }, current);
      return { target: stateTarget(next), context: next };
    },
    KEY_ESCAPE: ({ context }) => {
      if (context.disabled) return {};
      const current = modelTabStop(context);
      if (current === null) return {};
      if (context.anchor === null) {
        return { context: { ...context, focused: current, gridHasFocus: true } };
      }
      const next: CalendarModelContext = {
        ...context,
        focused: current,
        gridHasFocus: true,
        anchor: null,
        hover: null,
      };
      return { target: stateTarget(next), context: next };
    },
    CLICK_NEXT: ({ context }) => {
      if (context.disabled || MODEL_MAX.slice(0, 7) <= context.month) return {};
      const nextMonth = oracleAddMonthStr(context.month, 1);
      const next: CalendarModelContext = {
        ...context,
        month: nextMonth,
        focused: null,
        gridHasFocus: false,
      };
      return { target: stateTarget(next), context: next };
    },
    CLICK_PREV: ({ context }) => {
      if (context.disabled || MODEL_MIN.slice(0, 7) >= context.month) return {};
      const nextMonth = oracleAddMonthStr(context.month, -1);
      const next: CalendarModelContext = {
        ...context,
        month: nextMonth,
        focused: null,
        gridHasFocus: false,
      };
      return { target: stateTarget(next), context: next };
    },
    TOGGLE_DISABLED: ({ context }) => {
      const disabled = !context.disabled;
      const next: CalendarModelContext = {
        ...context,
        disabled,
        gridHasFocus: disabled ? false : context.gridHasFocus,
      };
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

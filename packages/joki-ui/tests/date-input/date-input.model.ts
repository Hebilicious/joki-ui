import { setup, types } from "xstate";

export type SegmentName = "month" | "day" | "year";

export interface DateInputMbtContext {
  readonly value: string | null;
  readonly defaultValue: string | null;
  readonly month: number | null;
  readonly day: number | null;
  readonly year: number | null;
  readonly bufferSegment: SegmentName | null;
  readonly bufferText: string;
  readonly advancedTo: SegmentName | null;
  readonly focused: SegmentName | null;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly rtl: boolean;
  readonly cancelValue: string | null;
}

const ORDER: readonly SegmentName[] = ["month", "day", "year"];
const DEFAULT_VALUE = "2026-11-02";

function daysInGregorianMonth(year: number, month: number): number {
  const isLeap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const lengths = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return lengths[month - 1] ?? 31;
}

function bounds(seg: SegmentName, year: number | null, month: number | null): readonly [number, number] {
  if (seg === "year") return [1, 9999];
  if (seg === "month") return [1, 12];
  return [1, month === null ? 31 : daysInGregorianMonth(year ?? 2000, month)];
}

function clampDayField(year: number | null, month: number | null, day: number | null): number | null {
  if (day === null || month === null) return day;
  const max = daysInGregorianMonth(year ?? 2000, month);
  return day > max ? max : day;
}

function formatIso(year: number | null, month: number | null, day: number | null): string | null {
  if (year === null || month === null || day === null) return null;
  if (year < 1 || year > 9999 || month < 1 || month > 12) return null;
  if (day < 1 || day > daysInGregorianMonth(year, month)) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseIso(iso: string | null): { readonly year: number | null; readonly month: number | null; readonly day: number | null } {
  if (iso === null) return { year: null, month: null, day: null };
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (match === null) return { year: null, month: null, day: null };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (formatIso(year, month, day) === null) return { year: null, month: null, day: null };
  return { year, month, day };
}

function syncFromValue(
  context: DateInputMbtContext,
  value: string | null,
  focused: SegmentName | null = context.focused,
): DateInputMbtContext {
  const parsed = parseIso(value);
  return {
    ...context,
    value,
    year: parsed.year,
    month: parsed.month,
    day: parsed.day,
    bufferSegment: null,
    bufferText: "",
    advancedTo: null,
    focused,
  };
}

function commitFields(
  context: DateInputMbtContext,
  next: { readonly year: number | null; readonly month: number | null; readonly day: number | null },
  options: { readonly advancedTo?: SegmentName | null; readonly focused?: SegmentName | null } = {},
): DateInputMbtContext {
  const candidate = formatIso(next.year, next.month, next.day);
  if (candidate !== context.value && context.cancelValue !== null && candidate === context.cancelValue) {
    return syncFromValue(context, context.value, context.focused);
  }
  return {
    ...context,
    value: candidate,
    year: next.year,
    month: next.month,
    day: next.day,
    bufferSegment: null,
    bufferText: "",
    advancedTo: options.advancedTo ?? null,
    focused: options.focused ?? context.focused,
  };
}

function finishBuffer(context: DateInputMbtContext): DateInputMbtContext {
  if (context.bufferSegment === null) {
    return context.advancedTo !== null ? { ...context, advancedTo: null } : context;
  }
  const day = clampDayField(context.year, context.month, context.day);
  return commitFields(context, { year: context.year, month: context.month, day });
}

function applyDigit(context: DateInputMbtContext, digit: string): DateInputMbtContext {
  if (context.disabled || context.readonly || context.focused === null) return context;
  const seg = context.focused;
  const [min, max] = bounds(seg, context.year, context.month);
  const maxDigits = seg === "year" ? 4 : 2;
  let text = context.bufferSegment === seg ? context.bufferText + digit : digit;
  if (text.length > maxDigits || Number(text) > max) text = digit;
  const num = Number(text);
  const done = text.length >= maxDigits || num * 10 > max;
  const fieldVal = num >= min && num <= max ? num : null;

  let year = seg === "year" ? fieldVal : context.year;
  let month = seg === "month" ? fieldVal : context.month;
  let day = seg === "day" ? fieldVal : context.day;
  if (!(seg === "year" && !done)) {
    day = clampDayField(year, month, day);
  }

  if (!done) {
    return {
      ...context,
      year,
      month,
      day,
      bufferSegment: seg,
      bufferText: text,
      advancedTo: null,
    };
  }

  const nextSeg = ORDER[ORDER.indexOf(seg) + 1] ?? null;
  const candidate = formatIso(year, month, day);
  if (candidate !== context.value && context.cancelValue !== null && candidate === context.cancelValue) {
    return syncFromValue(context, context.value, context.focused);
  }
  return {
    ...context,
    value: candidate,
    year,
    month,
    day,
    bufferSegment: null,
    bufferText: "",
    advancedTo: nextSeg,
    focused: nextSeg ?? seg,
  };
}

function applySeparator(context: DateInputMbtContext): DateInputMbtContext {
  if (context.disabled || context.readonly || context.focused === null) return context;
  const seg = context.focused;
  if (context.advancedTo === seg) {
    return { ...context, advancedTo: null };
  }
  const currentField = seg === "year" ? context.year : seg === "month" ? context.month : context.day;
  if (context.bufferSegment !== seg && currentField === null) return context;
  const finished = finishBuffer(context);
  const nextSeg = ORDER[ORDER.indexOf(seg) + 1] ?? null;
  return nextSeg !== null ? { ...finished, focused: nextSeg, advancedTo: null } : finished;
}

function applyStep(
  context: DateInputMbtContext,
  key: "ArrowUp" | "ArrowDown" | "PageUp" | "PageDown" | "Home" | "End",
): DateInputMbtContext {
  if (context.disabled || context.readonly || context.focused === null) return context;
  const seg = context.focused;
  const [min, max] = bounds(seg, context.year, context.month);
  const current = seg === "year" ? context.year : seg === "month" ? context.month : context.day;
  const now = new Date();
  let nextVal: number;
  if (key === "Home") {
    nextVal = min;
  } else if (key === "End") {
    nextVal = max;
  } else {
    const dir = key === "ArrowUp" || key === "PageUp" ? 1 : -1;
    const size =
      key === "PageUp" || key === "PageDown" ? (seg === "year" ? 5 : seg === "month" ? 3 : 7) : 1;
    if (current === null) {
      nextVal =
        seg === "year"
          ? now.getFullYear()
          : seg === "month"
            ? now.getMonth() + 1
            : Math.min(now.getDate(), max);
    } else {
      const span = max - min + 1;
      nextVal = min + ((((current - min + dir * size) % span) + span) % span);
    }
  }
  const year = seg === "year" ? nextVal : context.year;
  const month = seg === "month" ? nextVal : context.month;
  const day = clampDayField(year, month, seg === "day" ? nextVal : context.day);
  return commitFields(context, { year, month, day });
}

function applyRemove(context: DateInputMbtContext, backward: boolean): DateInputMbtContext {
  if (context.disabled || context.readonly || context.focused === null) return context;
  const seg = context.focused;
  if (backward && context.bufferSegment === seg && context.bufferText.length > 1) {
    const trimmed = context.bufferText.slice(0, -1);
    const [min, max] = bounds(seg, context.year, context.month);
    const num = Number(trimmed);
    const val = num >= min && num <= max ? num : null;
    const year = seg === "year" ? val : context.year;
    const month = seg === "month" ? val : context.month;
    const day = seg === "day" ? val : context.day;
    return {
      ...context,
      year,
      month,
      day,
      bufferSegment: seg,
      bufferText: trimmed,
      advancedTo: null,
    };
  }
  const current = seg === "year" ? context.year : seg === "month" ? context.month : context.day;
  if (current !== null || context.bufferSegment === seg) {
    const year = seg === "year" ? null : context.year;
    const month = seg === "month" ? null : context.month;
    const day = seg === "day" ? null : context.day;
    return commitFields(context, { year, month, day });
  }
  if (backward) {
    const prev = ORDER[ORDER.indexOf(seg) - 1] ?? null;
    if (prev !== null) return { ...context, focused: prev };
  }
  return context;
}

function applyHorizontal(context: DateInputMbtContext, key: "ArrowLeft" | "ArrowRight"): DateInputMbtContext {
  if (context.disabled || context.focused === null) return context;
  const offset = (key === "ArrowRight") !== context.rtl ? 1 : -1;
  const next = ORDER[ORDER.indexOf(context.focused) + offset] ?? null;
  if (next === null) return context;
  const finished = finishBuffer(context);
  return { ...finished, focused: next };
}

function applySetValue(context: DateInputMbtContext, nextValue: string | null): DateInputMbtContext {
  if (nextValue !== null && parseIso(nextValue).year === null) return context;
  if (nextValue !== context.value && context.cancelValue !== null && nextValue === context.cancelValue) {
    return context;
  }
  return syncFromValue(context, nextValue);
}

export function createDateInputMbtModel(initialValue: string | null = null) {
  const parsed = parseIso(initialValue);
  return setup({
    schemas: {
      context: types<DateInputMbtContext>(),
      events: {
        FOCUS: types<{ readonly segment: SegmentName }>(),
        BLUR: types<{}>(),
        TYPE_DIGIT: types<{ readonly digit: string }>(),
        TYPE_SEPARATOR: types<{}>(),
        STEP_KEY: types<{
          readonly key: "ArrowUp" | "ArrowDown" | "PageUp" | "PageDown" | "Home" | "End";
        }>(),
        NAV_KEY: types<{ readonly key: "ArrowLeft" | "ArrowRight" }>(),
        BACKSPACE: types<{}>(),
        DELETE: types<{}>(),
        ENTER: types<{}>(),
        PASTE: types<{ readonly text: string }>(),
        CONTROLLER_SET: types<{ readonly value: string | null }>(),
        CONTROLLER_CLEAR: types<{}>(),
        FORM_RESET: types<{}>(),
        SET_DISABLED: types<{ readonly value: boolean }>(),
        SET_READONLY: types<{ readonly value: boolean }>(),
        SET_RTL: types<{ readonly value: boolean }>(),
        SET_CANCEL_VALUE: types<{ readonly value: string | null }>(),
      },
    },
  }).createMachine({
    id: "jokiDateInputWidget" as const,
    initial: "ready",
    context: {
      value: initialValue,
      defaultValue: DEFAULT_VALUE,
      year: parsed.year,
      month: parsed.month,
      day: parsed.day,
      bufferSegment: null,
      bufferText: "",
      advancedTo: null,
      focused: null,
      disabled: false,
      readonly: false,
      rtl: false,
      cancelValue: null,
    },
    states: {
      ready: {
        on: {
          FOCUS: ({ context, event }) => {
            if (context.disabled) return { context };
            const finished =
              context.focused !== null && context.focused !== event.segment
                ? finishBuffer(context)
                : context;
            return { context: { ...finished, focused: event.segment } };
          },
          BLUR: ({ context }) => ({
            context: { ...finishBuffer(context), focused: null },
          }),
          TYPE_DIGIT: ({ context, event }) => ({
            context: applyDigit(context, event.digit),
          }),
          TYPE_SEPARATOR: ({ context }) => ({
            context: applySeparator(context),
          }),
          STEP_KEY: ({ context, event }) => ({
            context: applyStep(context, event.key),
          }),
          NAV_KEY: ({ context, event }) => ({
            context: applyHorizontal(context, event.key),
          }),
          BACKSPACE: ({ context }) => ({
            context: applyRemove(context, true),
          }),
          DELETE: ({ context }) => ({
            context: applyRemove(context, false),
          }),
          ENTER: ({ context }) => {
            if (context.focused === null) return { context };
            const finished = finishBuffer(context);
            const isPartial =
              finished.value === null &&
              (finished.year !== null || finished.month !== null || finished.day !== null);
            return {
              context:
                isPartial && !finished.readonly && !finished.disabled
                  ? { ...finished, focused: "month" }
                  : finished,
            };
          },
          PASTE: ({ context, event }) => ({
            context:
              context.disabled || context.readonly || context.focused === null
                ? context
                : applySetValue(context, event.text),
          }),
          CONTROLLER_SET: ({ context, event }) => ({
            context: applySetValue(context, event.value),
          }),
          CONTROLLER_CLEAR: ({ context }) => ({
            context: applySetValue(context, null),
          }),
          FORM_RESET: ({ context }) => ({
            context: applySetValue(context, context.defaultValue),
          }),
          SET_DISABLED: ({ context, event }) => ({
            context: event.value
              ? { ...finishBuffer(context), disabled: true, focused: null }
              : { ...context, disabled: false },
          }),
          SET_READONLY: ({ context, event }) => ({
            context: { ...context, readonly: event.value },
          }),
          SET_RTL: ({ context, event }) => ({
            context: { ...context, rtl: event.value },
          }),
          SET_CANCEL_VALUE: ({ context, event }) => ({
            context: { ...context, cancelValue: event.value },
          }),
        },
      },
    },
  });
}

export const controlledDateInputMbtModel = createDateInputMbtModel(null);
export const uncontrolledDateInputMbtModel = createDateInputMbtModel(DEFAULT_VALUE);

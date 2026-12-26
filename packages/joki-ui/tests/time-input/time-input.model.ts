import { setup, types } from "xstate";

export type TimeSegmentName = "hour" | "minute" | "dayPeriod";
export type EditingMode = "idle" | "buffering" | "justAdvanced";

export interface TimeInputMbtContext {
  readonly hourCycle: 12 | 24;
  readonly value: string | null;
  readonly defaultValue: string | null;
  readonly hour: number | null;
  readonly minute: number | null;
  readonly dayPeriod: number | null;
  readonly bufferSegment: TimeSegmentName | null;
  readonly bufferText: string;
  readonly advancedTo: TimeSegmentName | null;
  readonly focused: TimeSegmentName | null;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly rtl: boolean;
  readonly cancelValue: string | null;
}

interface TimeInputTransition {
  readonly target: `.${EditingMode}`;
  readonly context: TimeInputMbtContext;
}

const DEFAULT_VALUE = "09:30";

function orderOf(hourCycle: 12 | 24): readonly TimeSegmentName[] {
  return hourCycle === 12 ? ["hour", "minute", "dayPeriod"] : ["hour", "minute"];
}

function bounds(seg: TimeSegmentName, hourCycle: 12 | 24): readonly [number, number] {
  if (seg === "hour") return hourCycle === 12 ? [1, 12] : [0, 23];
  if (seg === "minute") return [0, 59];
  return [0, 1];
}

function fieldOf(context: TimeInputMbtContext, seg: TimeSegmentName): number | null {
  if (seg === "hour") return context.hour;
  if (seg === "minute") return context.minute;
  return context.dayPeriod;
}

function modeOf(context: TimeInputMbtContext): EditingMode {
  if (context.bufferSegment !== null) return "buffering";
  if (context.advancedTo !== null) return "justAdvanced";
  return "idle";
}

function toTransition(context: TimeInputMbtContext): TimeInputTransition {
  return { target: `.${modeOf(context)}`, context };
}

function formatIso(
  hourCycle: 12 | 24,
  hour: number | null,
  minute: number | null,
  dayPeriod: number | null,
): string | null {
  if (hour === null || minute === null) return null;
  if (hourCycle === 12 && dayPeriod === null) return null;
  const h24 = hourCycle === 12 ? (hour % 12) + (dayPeriod === 1 ? 12 : 0) : hour;
  if (h24 < 0 || h24 > 23 || minute < 0 || minute > 59) return null;
  return `${String(h24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function parseIso(
  iso: string | null,
  hourCycle: 12 | 24,
): { readonly hour: number | null; readonly minute: number | null; readonly dayPeriod: number | null } {
  if (iso === null) return { hour: null, minute: null, dayPeriod: null };
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(iso);
  if (match === null) return { hour: null, minute: null, dayPeriod: null };
  const rawHour = Number(match[1]);
  const minute = Number(match[2]);
  const second = Number(match[3] ?? 0);
  if (rawHour > 23 || minute > 59 || second > 59) {
    return { hour: null, minute: null, dayPeriod: null };
  }
  if (hourCycle === 12) {
    return { hour: rawHour % 12 || 12, minute, dayPeriod: rawHour >= 12 ? 1 : 0 };
  }
  return { hour: rawHour, minute, dayPeriod: null };
}

function syncFromValue(
  context: TimeInputMbtContext,
  value: string | null,
  focused: TimeSegmentName | null = context.focused,
): TimeInputMbtContext {
  const parsed = parseIso(value, context.hourCycle);
  return {
    ...context,
    value,
    hour: parsed.hour,
    minute: parsed.minute,
    dayPeriod: parsed.dayPeriod,
    bufferSegment: null,
    bufferText: "",
    advancedTo: null,
    focused,
  };
}

function commitFields(
  context: TimeInputMbtContext,
  next: {
    readonly hour: number | null;
    readonly minute: number | null;
    readonly dayPeriod: number | null;
  },
  options: { readonly advancedTo?: TimeSegmentName | null; readonly focused?: TimeSegmentName | null } = {},
): TimeInputMbtContext {
  const candidate = formatIso(context.hourCycle, next.hour, next.minute, next.dayPeriod);
  if (candidate !== context.value && context.cancelValue !== null && candidate === context.cancelValue) {
    return syncFromValue(context, context.value, context.focused);
  }
  return {
    ...context,
    value: candidate,
    hour: next.hour,
    minute: next.minute,
    dayPeriod: next.dayPeriod,
    bufferSegment: null,
    bufferText: "",
    advancedTo: options.advancedTo ?? null,
    focused: options.focused ?? context.focused,
  };
}

function finishBuffer(context: TimeInputMbtContext): TimeInputMbtContext {
  if (context.bufferSegment === null) {
    return context.advancedTo !== null ? { ...context, advancedTo: null } : context;
  }
  return commitFields(context, {
    hour: context.hour,
    minute: context.minute,
    dayPeriod: context.dayPeriod,
  });
}

function applyDigit(context: TimeInputMbtContext, digit: string): TimeInputMbtContext {
  if (context.disabled || context.readonly || context.focused === null) return context;
  const seg = context.focused;
  if (seg === "dayPeriod") return context;
  const [min, max] = bounds(seg, context.hourCycle);
  let text = context.bufferSegment === seg ? context.bufferText + digit : digit;
  if (text.length > 2 || Number(text) > max) text = digit;
  const num = Number(text);
  const done = text.length >= 2 || num * 10 > max;
  const fieldVal = num >= min && num <= max ? num : null;

  const hour = seg === "hour" ? fieldVal : context.hour;
  const minute = seg === "minute" ? fieldVal : context.minute;
  const dayPeriod = context.dayPeriod;

  if (!done) {
    return {
      ...context,
      hour,
      minute,
      dayPeriod,
      bufferSegment: seg,
      bufferText: text,
      advancedTo: null,
    };
  }

  const order = orderOf(context.hourCycle);
  const nextSeg = order[order.indexOf(seg) + 1] ?? null;
  return commitFields(
    context,
    { hour, minute, dayPeriod },
    { advancedTo: nextSeg, focused: nextSeg ?? seg },
  );
}

function applyPeriod(context: TimeInputMbtContext, letter: "a" | "p"): TimeInputMbtContext {
  if (context.disabled || context.readonly || context.focused === null) return context;
  if (context.hourCycle !== 12) return context;
  return commitFields(context, {
    hour: context.hour,
    minute: context.minute,
    dayPeriod: letter === "p" ? 1 : 0,
  });
}

function applySeparator(context: TimeInputMbtContext): TimeInputMbtContext {
  if (context.disabled || context.readonly || context.focused === null) return context;
  const seg = context.focused;
  if (context.advancedTo === seg) {
    return { ...context, advancedTo: null };
  }
  if (context.bufferSegment !== seg && fieldOf(context, seg) === null) return context;
  const finished = finishBuffer(context);
  const order = orderOf(context.hourCycle);
  const nextSeg = order[order.indexOf(seg) + 1] ?? null;
  return nextSeg !== null ? { ...finished, focused: nextSeg, advancedTo: null } : finished;
}

function applyStep(
  context: TimeInputMbtContext,
  key: "ArrowUp" | "ArrowDown" | "PageUp" | "PageDown" | "Home" | "End",
): TimeInputMbtContext {
  if (context.disabled || context.readonly || context.focused === null) return context;
  const seg = context.focused;
  const [min, max] = bounds(seg, context.hourCycle);
  const current = fieldOf(context, seg);
  let nextVal: number;
  if (key === "Home") {
    nextVal = min;
  } else if (key === "End") {
    nextVal = max;
  } else {
    const dir = key === "ArrowUp" || key === "PageUp" ? 1 : -1;
    const size =
      key === "PageUp" || key === "PageDown"
        ? seg === "hour"
          ? 3
          : seg === "minute"
            ? 15
            : 1
        : 1;
    if (current === null) {
      nextVal = dir === 1 ? min : max;
    } else {
      const span = max - min + 1;
      nextVal = min + ((((current - min + dir * size) % span) + span) % span);
    }
  }
  return commitFields(context, {
    hour: seg === "hour" ? nextVal : context.hour,
    minute: seg === "minute" ? nextVal : context.minute,
    dayPeriod: seg === "dayPeriod" ? nextVal : context.dayPeriod,
  });
}

function applyRemove(context: TimeInputMbtContext, backward: boolean): TimeInputMbtContext {
  if (context.disabled || context.readonly || context.focused === null) return context;
  const seg = context.focused;
  if (fieldOf(context, seg) !== null || context.bufferSegment === seg) {
    return commitFields(context, {
      hour: seg === "hour" ? null : context.hour,
      minute: seg === "minute" ? null : context.minute,
      dayPeriod: seg === "dayPeriod" ? null : context.dayPeriod,
    });
  }
  if (backward) {
    const order = orderOf(context.hourCycle);
    const prev = order[order.indexOf(seg) - 1] ?? null;
    if (prev !== null) return { ...context, focused: prev, advancedTo: null };
  }
  return context;
}

function applyHorizontal(
  context: TimeInputMbtContext,
  key: "ArrowLeft" | "ArrowRight",
): TimeInputMbtContext {
  if (context.disabled || context.focused === null) return context;
  const order = orderOf(context.hourCycle);
  const offset = (key === "ArrowRight") !== context.rtl ? 1 : -1;
  const next = order[order.indexOf(context.focused) + offset] ?? null;
  if (next === null) return context;
  const finished = finishBuffer(context);
  return { ...finished, focused: next, advancedTo: null };
}

function applySetValue(context: TimeInputMbtContext, nextValue: string | null): TimeInputMbtContext {
  const parsed = parseIso(nextValue, context.hourCycle);
  const normalized =
    nextValue === null ? null : formatIso(context.hourCycle, parsed.hour, parsed.minute, parsed.dayPeriod);
  if (nextValue !== null && normalized === null) return context;
  if (
    normalized !== context.value &&
    context.cancelValue !== null &&
    normalized === context.cancelValue
  ) {
    return context;
  }
  return syncFromValue(context, normalized);
}

export function createTimeInputMbtModel(
  initialValue: string | null = null,
  hourCycle: 12 | 24 = 12,
) {
  const parsed = parseIso(initialValue, hourCycle);
  return setup({
    schemas: {
      context: types<TimeInputMbtContext>(),
      events: {
        FOCUS: types<{ readonly segment: TimeSegmentName }>(),
        BLUR: types<{}>(),
        TYPE_DIGIT: types<{ readonly digit: string }>(),
        TYPE_PERIOD: types<{ readonly letter: "a" | "p" }>(),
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
    id: "jokiTimeInputWidget" as const,
    initial: "idle",
    context: {
      hourCycle,
      value: initialValue,
      defaultValue: DEFAULT_VALUE,
      hour: parsed.hour,
      minute: parsed.minute,
      dayPeriod: parsed.dayPeriod,
      bufferSegment: null,
      bufferText: "",
      advancedTo: null,
      focused: null,
      disabled: false,
      readonly: false,
      rtl: false,
      cancelValue: null,
    },
    on: {
      FOCUS: ({ context, event }) => {
        if (context.disabled || !orderOf(context.hourCycle).includes(event.segment)) {
          return toTransition(context);
        }
        const finished =
          context.focused !== null && context.focused !== event.segment
            ? finishBuffer(context)
            : context;
        return toTransition({ ...finished, focused: event.segment });
      },
      BLUR: ({ context }) => toTransition({ ...finishBuffer(context), focused: null }),
      TYPE_DIGIT: ({ context, event }) => toTransition(applyDigit(context, event.digit)),
      TYPE_PERIOD: ({ context, event }) => toTransition(applyPeriod(context, event.letter)),
      TYPE_SEPARATOR: ({ context }) => toTransition(applySeparator(context)),
      STEP_KEY: ({ context, event }) => toTransition(applyStep(context, event.key)),
      NAV_KEY: ({ context, event }) => toTransition(applyHorizontal(context, event.key)),
      BACKSPACE: ({ context }) => toTransition(applyRemove(context, true)),
      DELETE: ({ context }) => toTransition(applyRemove(context, false)),
      ENTER: ({ context }) => {
        if (context.focused === null) return toTransition(context);
        const finished = finishBuffer(context);
        const isPartial =
          finished.value === null &&
          (finished.hour !== null || finished.minute !== null || finished.dayPeriod !== null);
        return toTransition(
          isPartial && !finished.readonly && !finished.disabled
            ? { ...finished, focused: "hour" }
            : finished,
        );
      },
      PASTE: ({ context, event }) =>
        toTransition(
          context.disabled || context.readonly || context.focused === null
            ? context
            : applySetValue(context, event.text),
        ),
      CONTROLLER_SET: ({ context, event }) => toTransition(applySetValue(context, event.value)),
      CONTROLLER_CLEAR: ({ context }) => toTransition(applySetValue(context, null)),
      FORM_RESET: ({ context }) => toTransition(applySetValue(context, context.defaultValue)),
      SET_DISABLED: ({ context, event }) =>
        toTransition(
          event.value
            ? { ...finishBuffer(context), disabled: true, focused: null }
            : { ...context, disabled: false },
        ),
      SET_READONLY: ({ context, event }) => toTransition({ ...context, readonly: event.value }),
      SET_RTL: ({ context, event }) => toTransition({ ...context, rtl: event.value }),
      SET_CANCEL_VALUE: ({ context, event }) =>
        toTransition({ ...context, cancelValue: event.value }),
    },
    states: {
      idle: {},
      buffering: {},
      justAdvanced: {},
    },
  });
}

export const controlledTimeInput12Model = createTimeInputMbtModel(null, 12);
export const uncontrolledTimeInput12Model = createTimeInputMbtModel(DEFAULT_VALUE, 12);
export const controlledTimeInput24Model = createTimeInputMbtModel(null, 24);

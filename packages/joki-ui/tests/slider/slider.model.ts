import { setup, types } from "xstate";

export type ThumbIndex = 0 | 1;
export type Pair = readonly [number, number];

const MIN = 0;
const MAX = 100;
const STEP = 25;
const LARGE_STEP = 50;
const MIN_GAP = 25;

export interface SliderModelInput {
  readonly readonly: boolean;
}

export interface SliderModelContext {
  readonly readonly: boolean;
  readonly values: Pair;
  readonly focused: ThumbIndex | null;
  readonly activeThumb: ThumbIndex | null;
  readonly sessionStart: Pair | null;
  readonly committedOnLastEvent: boolean;
}

export function expectedBounds(values: Pair, index: ThumbIndex): { readonly lower: number; readonly upper: number } {
  if (index === 0) return { lower: MIN, upper: Math.max(MIN, values[1] - MIN_GAP) };
  return { lower: Math.min(MAX, values[0] + MIN_GAP), upper: MAX };
}

function clampTo(value: number, lower: number, upper: number): number {
  return Math.min(Math.max(value, lower), upper);
}

function snapAndClamp(values: Pair, index: ThumbIndex, rawTarget: number): Pair {
  const snapped = Math.round(rawTarget / STEP) * STEP;
  const { lower, upper } = expectedBounds(values, index);
  const next = clampTo(snapped, lower, upper);
  return index === 0 ? [next, values[1]] : [values[0], next];
}

function nearestThumb(values: Pair, pressed: number): ThumbIndex {
  return Math.abs(values[1] - pressed) < Math.abs(values[0] - pressed) ? 1 : 0;
}

function pairEquals(a: Pair, b: Pair): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

function commitSession(context: SliderModelContext): SliderModelContext {
  const changed = context.sessionStart !== null && !pairEquals(context.sessionStart, context.values);
  return {
    ...context,
    activeThumb: null,
    sessionStart: null,
    committedOnLastEvent: changed,
  };
}

function applyKey(context: SliderModelContext, key: string, shiftKey = false) {
  const index = context.focused;
  if (index === null || context.readonly) return { context: { ...context, committedOnLastEvent: false } };
  const current = context.values[index];
  const { lower, upper } = expectedBounds(context.values, index);
  let target: number;
  if (key === "Home") target = lower;
  else if (key === "End") target = upper;
  else if (key === "PageUp") target = current + LARGE_STEP;
  else if (key === "PageDown") target = current - LARGE_STEP;
  else if (key === "ArrowRight") target = current + (shiftKey ? LARGE_STEP : STEP);
  else if (key === "ArrowLeft") target = current - (shiftKey ? LARGE_STEP : STEP);
  else return { context: { ...context, committedOnLastEvent: false } };

  return {
    target: ".stepping" as const,
    context: {
      ...context,
      values: snapAndClamp(context.values, index, target),
      activeThumb: index,
      sessionStart: context.sessionStart ?? context.values,
      committedOnLastEvent: false,
    },
  };
}

function startTrackPress(context: SliderModelContext, fraction: number) {
  if (context.readonly) return { context: { ...context, committedOnLastEvent: false } };
  const committed = commitSession(context);
  const pressed = fraction * MAX;
  const chosen = nearestThumb(committed.values, pressed);
  return {
    target: "#jokiSliderWidget.dragging" as const,
    context: {
      ...committed,
      values: snapAndClamp(committed.values, chosen, pressed),
      focused: chosen,
      activeThumb: chosen,
      sessionStart: committed.values,
    },
  };
}

export const sliderModel = setup({
  schemas: {
    input: types<SliderModelInput>(),
    context: types<SliderModelContext>(),
    events: {
      FOCUS_THUMB: types<{ index: ThumbIndex }>(),
      ARROW_RIGHT: types<{}>(),
      ARROW_LEFT: types<{}>(),
      SHIFT_ARROW_RIGHT: types<{}>(),
      PAGE_UP: types<{}>(),
      PAGE_DOWN: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      KEY_UP: types<{}>(),
      LEAVE: types<{}>(),
      PRESS_TRACK: types<{ fraction: number }>(),
      DRAG_MOVE: types<{ fraction: number }>(),
      POINTER_UP: types<{}>(),
      POINTER_CANCEL: types<{}>(),
      MODEL_SET: types<{ value: Pair }>(),
    },
  },
}).createMachine({
  id: "jokiSliderWidget" as const,
  initial: "outside",
  context: ({ input }) => ({
    readonly: input.readonly,
    values: [25, 75] as const,
    focused: null,
    activeThumb: null,
    sessionStart: null,
    committedOnLastEvent: false,
  }),
  on: {
    MODEL_SET: ({ context, event }) => ({
      context: { ...context, values: event.value, committedOnLastEvent: false },
    }),
  },
  states: {
    outside: {
      on: {
        FOCUS_THUMB: ({ context, event }) => ({
          target: "focused",
          context: { ...context, focused: event.index, committedOnLastEvent: false },
        }),
        PRESS_TRACK: ({ context, event }) => startTrackPress(context, event.fraction),
      },
    },
    focused: {
      initial: "ready",
      on: {
        ARROW_RIGHT: ({ context }) => applyKey(context, "ArrowRight"),
        ARROW_LEFT: ({ context }) => applyKey(context, "ArrowLeft"),
        SHIFT_ARROW_RIGHT: ({ context }) => applyKey(context, "ArrowRight", true),
        PAGE_UP: ({ context }) => applyKey(context, "PageUp"),
        PAGE_DOWN: ({ context }) => applyKey(context, "PageDown"),
        HOME: ({ context }) => applyKey(context, "Home"),
        END: ({ context }) => applyKey(context, "End"),
        PRESS_TRACK: ({ context, event }) => startTrackPress(context, event.fraction),
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...commitSession(context), focused: null },
        }),
      },
      states: {
        ready: {
          on: {
            FOCUS_THUMB: ({ context, event }) => ({
              context: { ...context, focused: event.index, committedOnLastEvent: false },
            }),
          },
        },
        stepping: {
          on: {
            KEY_UP: ({ context }) => ({
              target: "ready",
              context: commitSession(context),
            }),
          },
        },
      },
    },
    dragging: {
      on: {
        ARROW_RIGHT: ({ context }) => ({
          context: { ...context, committedOnLastEvent: false },
        }),
        DRAG_MOVE: ({ context, event }) => {
          const thumb = context.activeThumb;
          if (thumb === null) return { context: { ...context, committedOnLastEvent: false } };
          return {
            context: {
              ...context,
              values: snapAndClamp(context.values, thumb, event.fraction * MAX),
              committedOnLastEvent: false,
            },
          };
        },
        POINTER_UP: ({ context }) => ({
          target: "focused",
          context: commitSession(context),
        }),
        POINTER_CANCEL: ({ context }) => ({
          target: "focused",
          context: commitSession(context),
        }),
      },
    },
  },
});

import { setup, types } from "xstate";
import { keyTarget, moveThumb, thumbBounds, thumbForPress, type SliderRange } from "../../src/slider/slider-values.js";

export const MBT_RANGE: SliderRange = {
  min: 0,
  max: 100,
  step: 25,
  largeStep: 50,
  minStepsBetweenThumbs: 1,
};

export type ThumbIndex = 0 | 1;
export type Pair = readonly [number, number];

export interface SliderModelInput {
  readonly readonly: boolean;
}

export interface SliderModelContext {
  readonly readonly: boolean;
  readonly values: Pair;
  readonly focused: ThumbIndex | null;
  readonly activeThumb: ThumbIndex | null;
  readonly sessionStart: Pair | null;
  readonly hasCommitted: boolean;
}

function pairEquals(a: Pair, b: Pair): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

function asPair(values: readonly number[]): Pair {
  return [values[0] ?? 0, values[1] ?? 100];
}

function commitSession(context: SliderModelContext): SliderModelContext {
  const changed = context.sessionStart !== null && !pairEquals(context.sessionStart, context.values);
  return {
    ...context,
    activeThumb: null,
    sessionStart: null,
    hasCommitted: context.hasCommitted || changed,
  };
}

function applyKey(context: SliderModelContext, key: string, shiftKey = false) {
  const index = context.focused;
  if (index === null || context.readonly) return { context };
  const target = keyTarget(
    key,
    { shiftKey, rtl: false, orientation: "horizontal" },
    context.values[index],
    thumbBounds(context.values, index, MBT_RANGE),
    MBT_RANGE,
  );
  if (target === null) return { context };
  const next = asPair(moveThumb(context.values, index, target, MBT_RANGE));
  return {
    target: ".stepping" as const,
    context: {
      ...context,
      values: next,
      activeThumb: index,
      sessionStart: context.sessionStart ?? context.values,
    },
  };
}

function startTrackPress(context: SliderModelContext, fraction: number) {
  if (context.readonly) return { context };
  const committed = commitSession(context);
  const pressed = fraction * 100;
  const { index } = thumbForPress(committed.values, pressed);
  const chosen = (index ?? 0) as ThumbIndex;
  const next = asPair(moveThumb(committed.values, chosen, pressed, MBT_RANGE));
  return {
    target: "#jokiSliderWidget.dragging" as const,
    context: {
      ...committed,
      values: next,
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
    hasCommitted: false,
  }),
  on: {
    MODEL_SET: ({ context, event }) => ({
      context: { ...context, values: event.value },
    }),
  },
  states: {
    outside: {
      on: {
        FOCUS_THUMB: ({ context, event }) => ({
          target: "focused",
          context: { ...context, focused: event.index },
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
              context: { ...context, focused: event.index },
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
        DRAG_MOVE: ({ context, event }) => {
          const thumb = context.activeThumb;
          if (thumb === null) return { context };
          const next = asPair(moveThumb(context.values, thumb, event.fraction * 100, MBT_RANGE));
          return {
            context: { ...context, values: next },
          };
        },
        POINTER_UP: ({ context }) => ({
          target: "focused",
          context: commitSession(context),
        }),
      },
    },
  },
});

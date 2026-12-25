import { setup, types } from "xstate";
import type { SegmentedControlDirection } from "../../src/index.js";

export const ENABLED_SEGMENTS = ["list", "grid", "calendar"] as const;
export type EnabledSegment = (typeof ENABLED_SEGMENTS)[number];

function stepSegment(current: EnabledSegment, step: 1 | -1): EnabledSegment {
  const index = ENABLED_SEGMENTS.indexOf(current);
  return ENABLED_SEGMENTS[(index + step + ENABLED_SEGMENTS.length) % ENABLED_SEGMENTS.length]!;
}

function nextDirection(
  from: EnabledSegment | null,
  to: EnabledSegment | null,
): SegmentedControlDirection {
  if (from === null || to === null || from === to) return "none";
  return ENABLED_SEGMENTS.indexOf(to) > ENABLED_SEGMENTS.indexOf(from) ? "right" : "left";
}

export interface SegmentedModelInput {
  readonly readonly: boolean;
}

export interface SegmentedModelContext {
  readonly readonly: boolean;
  readonly chosen: EnabledSegment | null;
  readonly focused: EnabledSegment | undefined;
  readonly direction: SegmentedControlDirection;
}

function applyChoice(
  context: SegmentedModelContext,
  next: EnabledSegment | null,
  focused: EnabledSegment | undefined = context.focused,
) {
  if (next === context.chosen) {
    return { context: { ...context, focused } };
  }
  return {
    context: {
      ...context,
      chosen: next,
      focused,
      direction: nextDirection(context.chosen, next),
    },
  };
}

function stepFocus(context: SegmentedModelContext, step: 1 | -1) {
  const next = stepSegment(context.focused!, step);
  if (context.readonly) {
    return { context: { ...context, focused: next } };
  }
  return applyChoice(context, next, next);
}

export const segmentedModel = setup({
  schemas: {
    input: types<SegmentedModelInput>(),
    context: types<SegmentedModelContext>(),
    events: {
      FOCUS_ITEM: types<{ value: EnabledSegment }>(),
      CLICK_ITEM: types<{ value: EnabledSegment }>(),
      ARROW_RIGHT: types<{}>(),
      ARROW_LEFT: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      SPACE: types<{}>(),
      LEAVE: types<{}>(),
      MODEL_SET: types<{ value: EnabledSegment }>(),
      MODEL_CLEAR: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiSegmentedControlWidget" as const,
  initial: "outside",
  context: ({ input }) => ({
    readonly: input.readonly,
    chosen: null,
    focused: undefined,
    direction: "none",
  }),
  on: {
    FOCUS_ITEM: ({ context, event }) => ({
      target: ".focused",
      context: { ...context, focused: event.value },
    }),
    CLICK_ITEM: ({ context, event }) => ({
      target: ".focused",
      ...(context.readonly
        ? { context: { ...context, focused: event.value } }
        : applyChoice(context, event.value, event.value)),
    }),
    MODEL_SET: ({ context, event }) => applyChoice(context, event.value),
    MODEL_CLEAR: ({ context }) => applyChoice(context, null),
  },
  states: {
    outside: {},
    focused: {
      on: {
        ARROW_RIGHT: ({ context }) => stepFocus(context, 1),
        ARROW_DOWN: ({ context }) => stepFocus(context, 1),
        ARROW_LEFT: ({ context }) => stepFocus(context, -1),
        ARROW_UP: ({ context }) => stepFocus(context, -1),
        SPACE: ({ context }) =>
          context.readonly ? { context } : applyChoice(context, context.focused!),
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...context, focused: undefined },
        }),
      },
    },
  },
});

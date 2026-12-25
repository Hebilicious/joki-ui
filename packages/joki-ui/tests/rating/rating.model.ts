import { setup, types } from "xstate";

export const MODEL_MAX = 3;
export const MODEL_SCORES = [0.5, 1, 1.5, 2, 2.5, 3] as const;
export const MODEL_DEFAULT = 1.5;

export interface RatingModelContext {
  readonly value: number | null;
  readonly highlighted: number | null;
  readonly deselectable: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

function isInteractive(context: RatingModelContext): boolean {
  return !context.disabled && !context.readonly;
}

function modeTarget(context: Pick<RatingModelContext, "disabled" | "readonly" | "highlighted">) {
  if (context.disabled || context.readonly) return ".locked" as const;
  return context.highlighted !== null ? (".previewing" as const) : (".idle" as const);
}

function stepScore(current: number | null, delta: 1 | -1): number {
  const index = current === null ? 0 : MODEL_SCORES.indexOf(current as (typeof MODEL_SCORES)[number]);
  const start = index === -1 ? 0 : index;
  const nextIndex = Math.min(Math.max(start + delta, 0), MODEL_SCORES.length - 1);
  return MODEL_SCORES[nextIndex]!;
}

export const ratingModel = setup({
  schemas: {
    context: types<RatingModelContext>(),
    events: {
      CLICK: types<{ readonly score: number }>(),
      HOVER: types<{ readonly score: number }>(),
      LEAVE: types<{}>(),
      ARROW_NEXT: types<{}>(),
      ARROW_PREV: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      RESET: types<{}>(),
      TOGGLE_DESELECTABLE: types<{}>(),
      TOGGLE_DISABLED: types<{}>(),
      TOGGLE_READONLY: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiRatingWidget" as const,
  initial: "idle",
  context: {
    value: MODEL_DEFAULT,
    highlighted: null,
    deselectable: false,
    disabled: false,
    readonly: false,
  },
  on: {
    TOGGLE_DESELECTABLE: ({ context }) => ({
      context: { ...context, deselectable: !context.deselectable },
    }),
    TOGGLE_DISABLED: ({ context }) => {
      const disabled = !context.disabled;
      const next: RatingModelContext = {
        ...context,
        disabled,
        highlighted: disabled || context.readonly ? null : context.highlighted,
      };
      return { target: modeTarget(next), context: next };
    },
    TOGGLE_READONLY: ({ context }) => {
      const readonly = !context.readonly;
      const next: RatingModelContext = {
        ...context,
        readonly,
        highlighted: context.disabled || readonly ? null : context.highlighted,
      };
      return { target: modeTarget(next), context: next };
    },
    HOVER: ({ context, event }) => {
      if (!isInteractive(context)) return {};
      const next: RatingModelContext = { ...context, highlighted: event.score };
      return { target: ".previewing", context: next };
    },
    LEAVE: ({ context }) => {
      if (!isInteractive(context) || context.highlighted === null) return {};
      return { target: ".idle", context: { ...context, highlighted: null } };
    },
    CLICK: ({ context, event }) => {
      if (!isInteractive(context)) return {};
      const value = context.deselectable && context.value === event.score ? null : event.score;
      const highlighted = value === null ? null : context.highlighted;
      const next: RatingModelContext = { ...context, value, highlighted };
      return { target: modeTarget(next), context: next };
    },
    ARROW_NEXT: ({ context }) => {
      if (!isInteractive(context)) return {};
      const value = stepScore(context.value, 1);
      if (value === context.value) return {};
      return { target: ".idle", context: { ...context, value, highlighted: null } };
    },
    ARROW_PREV: ({ context }) => {
      if (!isInteractive(context)) return {};
      const value = stepScore(context.value, -1);
      if (value === context.value) return {};
      return { target: ".idle", context: { ...context, value, highlighted: null } };
    },
    HOME: ({ context }) => {
      if (!isInteractive(context)) return {};
      const value = MODEL_SCORES[0];
      if (value === context.value) return {};
      return { target: ".idle", context: { ...context, value, highlighted: null } };
    },
    END: ({ context }) => {
      if (!isInteractive(context)) return {};
      const value = MODEL_SCORES[MODEL_SCORES.length - 1]!;
      if (value === context.value) return {};
      return { target: ".idle", context: { ...context, value, highlighted: null } };
    },
    RESET: ({ context }) => {
      const next: RatingModelContext = {
        ...context,
        value: MODEL_DEFAULT,
        highlighted: null,
      };
      return { target: modeTarget(next), context: next };
    },
  },
  states: {
    idle: {},
    previewing: {},
    locked: {},
  },
});

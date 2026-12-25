/* XState v6 state machine for JokiRating pointer hover preview and committed score state.

   Behavioral design follows ui-sdk's rating primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/rating/rating.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { setup, types } from "xstate";

export interface RatingMachineInput {
  readonly initialValue: number | null;
}

export interface RatingMachineContext {
  readonly value: number | null;
  readonly highlighted: number | null;
}

export function normalizeScore(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export const ratingMachine = setup({
  schemas: {
    input: types<RatingMachineInput>(),
    context: types<RatingMachineContext>(),
    events: {
      POINTER_PREVIEW: types<{ readonly score: number }>(),
      POINTER_LEAVE: types<{}>(),
      COMMIT_VALUE: types<{ readonly value: number | null; readonly clearPreview?: boolean }>(),
      SYNC_VALUE: types<{ readonly value: number | null }>(),
    },
  },
}).createMachine({
  id: "jokiRating" as const,
  initial: "idle",
  context: ({ input }) => ({
    value: normalizeScore(input.initialValue),
    highlighted: null,
  }),
  on: {
    SYNC_VALUE: ({ context, event }) => {
      const next = normalizeScore(event.value);
      return next === context.value ? {} : { context: { ...context, value: next } };
    },
    COMMIT_VALUE: ({ context, event }) => {
      const next = normalizeScore(event.value);
      return next === context.value ? {} : { context: { ...context, value: next } };
    },
  },
  states: {
    idle: {
      on: {
        POINTER_PREVIEW: ({ context, event }) => {
          const score = normalizeScore(event.score);
          return score === null
            ? {}
            : { target: "previewing", context: { ...context, highlighted: score } };
        },
        POINTER_LEAVE: () => ({}),
      },
    },

    previewing: {
      on: {
        POINTER_PREVIEW: ({ context, event }) => {
          const score = normalizeScore(event.score);
          return score === null || score === context.highlighted
            ? {}
            : { context: { ...context, highlighted: score } };
        },
        POINTER_LEAVE: ({ context }) => ({
          target: "idle",
          context: { ...context, highlighted: null },
        }),
        COMMIT_VALUE: ({ context, event }) => {
          const next = normalizeScore(event.value);
          if (event.clearPreview) {
            return {
              target: "idle",
              context: { ...context, value: next, highlighted: null },
            };
          }
          return next === context.value ? {} : { context: { ...context, value: next } };
        },
      },
    },
  },
});

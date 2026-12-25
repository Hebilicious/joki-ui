/* XState v6 state machine for JokiRating interaction modes (interactive idle/previewing vs locked
   disabled/readonly) and committed vs hover-previewed score transitions.

   Behavioral design follows ui-sdk's rating primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/rating/rating.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { setup, types, type SnapshotFrom } from "xstate";

export interface RatingMachineInput {
  readonly initialValue: number | null;
  readonly initialDefault: number | null;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

export interface RatingMachineContext {
  readonly value: number | null;
  readonly initial: number | null;
  readonly highlighted: number | null;
  readonly disabled: boolean;
  readonly readonly: boolean;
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
      SYNC_INITIAL: types<{ readonly value: number | null }>(),
      RESET: types<{}>(),
      SYNC_MODES: types<{ readonly disabled: boolean; readonly readonly: boolean }>(),
    },
  },
}).createMachine({
  id: "jokiRating" as const,
  initial: "choosing",
  context: ({ input }) => ({
    value: normalizeScore(input.initialValue),
    initial: normalizeScore(input.initialDefault),
    highlighted: null,
    disabled: input.disabled,
    readonly: input.readonly,
  }),
  states: {
    choosing: {
      always: ({ context }) =>
        context.disabled || context.readonly ? { target: "locked" } : { target: "interactive" },
    },

    interactive: {
      initial: "idle",
      on: {
        SYNC_MODES: ({ context, event }) => {
          if (event.disabled || event.readonly) {
            return {
              target: "#jokiRating.locked",
              context: {
                ...context,
                disabled: event.disabled,
                readonly: event.readonly,
                highlighted: null,
              },
            };
          }
          return context.disabled === event.disabled && context.readonly === event.readonly
            ? {}
            : { context: { ...context, disabled: false, readonly: false } };
        },
        SYNC_VALUE: ({ context, event }) => {
          const next = normalizeScore(event.value);
          return next === context.value ? {} : { context: { ...context, value: next } };
        },
        SYNC_INITIAL: ({ context, event }) => {
          const next = normalizeScore(event.value);
          return next === context.initial ? {} : { context: { ...context, initial: next } };
        },
        RESET: ({ context }) => ({
          target: ".idle",
          context: { ...context, value: context.initial, highlighted: null },
        }),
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
            COMMIT_VALUE: ({ context, event }) => {
              const next = normalizeScore(event.value);
              return next === context.value ? {} : { context: { ...context, value: next } };
            },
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
    },

    locked: {
      on: {
        POINTER_PREVIEW: () => ({}),
        POINTER_LEAVE: () => ({}),
        SYNC_MODES: ({ context, event }) => {
          if (!event.disabled && !event.readonly) {
            return {
              target: "#jokiRating.interactive.idle",
              context: {
                ...context,
                disabled: false,
                readonly: false,
                highlighted: null,
              },
            };
          }
          return context.disabled === event.disabled && context.readonly === event.readonly
            ? {}
            : {
                context: {
                  ...context,
                  disabled: event.disabled,
                  readonly: event.readonly,
                  highlighted: null,
                },
              };
        },
        SYNC_VALUE: ({ context, event }) => {
          const next = normalizeScore(event.value);
          return next === context.value ? {} : { context: { ...context, value: next } };
        },
        SYNC_INITIAL: ({ context, event }) => {
          const next = normalizeScore(event.value);
          return next === context.initial ? {} : { context: { ...context, initial: next } };
        },
        RESET: ({ context }) => ({
          context: { ...context, value: context.initial, highlighted: null },
        }),
        COMMIT_VALUE: ({ context, event }) => {
          const next = normalizeScore(event.value);
          return next === context.value ? {} : { context: { ...context, value: next, highlighted: null } };
        },
      },
    },
  },
});

export type RatingSnapshot = SnapshotFrom<typeof ratingMachine>;

export function isRatingPreviewing(snapshot: RatingSnapshot): boolean {
  return snapshot.matches({ interactive: "previewing" });
}

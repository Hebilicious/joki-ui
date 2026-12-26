import { setup, types } from "xstate";
import type { ISODate } from "../shared/date/index.js";
import type { DatePickerOpenChangeReason } from "./date-picker-context.js";

export type DatePickerSlotIndex = 0 | 1;

export interface DatePickerSlotContext {
  readonly draft: string | null;
  readonly draftFor: string;
  readonly awaitingNull: boolean;
}

export const datePickerSlotMachine = setup({
  schemas: {
    context: types<DatePickerSlotContext>(),
    events: {
      TYPE: types<{ readonly text: string; readonly valueKey: string }>(),
      MARK_INVALID: types<{ readonly valueKey: string }>(),
      COMMIT_PARTIAL: types<{
        readonly valueKey: string;
        readonly draft: string | null;
        readonly invalid: boolean;
        readonly awaitingNull: boolean;
      }>(),
      CLEAR: types<{ readonly valueKey: string }>(),
      SYNC_VALUE: types<{ readonly valueKey: string }>(),
      SETTLE_PENDING: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiDatePickerSlot" as const,
  initial: "clean",
  context: {
    draft: null,
    draftFor: "",
    awaitingNull: false,
  },
  states: {
    clean: {
      on: {
        TYPE: ({ event }) => ({
          target: "drafting",
          context: { draft: event.text, draftFor: event.valueKey, awaitingNull: false },
        }),
        MARK_INVALID: () => ({}),
        COMMIT_PARTIAL: ({ event }) =>
          event.draft !== null
            ? {
                target: event.invalid ? "invalid" : "drafting",
                context: {
                  draft: event.draft,
                  draftFor: event.valueKey,
                  awaitingNull: event.awaitingNull,
                },
              }
            : {
                context: {
                  draft: null,
                  draftFor: event.valueKey,
                  awaitingNull: event.awaitingNull,
                },
              },
        CLEAR: ({ event }) => ({
          context: { draft: null, draftFor: event.valueKey, awaitingNull: false },
        }),
        SYNC_VALUE: ({ context, event }) =>
          context.draftFor === event.valueKey && !context.awaitingNull
            ? {}
            : { context: { draft: null, draftFor: event.valueKey, awaitingNull: false } },
        SETTLE_PENDING: ({ context }) =>
          context.awaitingNull ? { context: { ...context, awaitingNull: false } } : {},
      },
    },
    drafting: {
      on: {
        TYPE: ({ event }) => ({
          context: { draft: event.text, draftFor: event.valueKey, awaitingNull: false },
        }),
        MARK_INVALID: ({ context, event }) =>
          context.draftFor === event.valueKey ? { target: "invalid" } : {},
        COMMIT_PARTIAL: ({ event }) =>
          event.draft === null
            ? {
                target: "clean",
                context: {
                  draft: null,
                  draftFor: event.valueKey,
                  awaitingNull: event.awaitingNull,
                },
              }
            : {
                target: event.invalid ? "invalid" : "drafting",
                context: {
                  draft: event.draft,
                  draftFor: event.valueKey,
                  awaitingNull: event.awaitingNull,
                },
              },
        CLEAR: ({ event }) => ({
          target: "clean",
          context: { draft: null, draftFor: event.valueKey, awaitingNull: false },
        }),
        SYNC_VALUE: ({ context, event }) => {
          if (context.awaitingNull && event.valueKey === "null") {
            return { context: { ...context, draftFor: event.valueKey, awaitingNull: false } };
          }
          return context.draftFor !== event.valueKey
            ? {
                target: "clean",
                context: { draft: null, draftFor: event.valueKey, awaitingNull: false },
              }
            : {};
        },
        SETTLE_PENDING: ({ context }) =>
          context.awaitingNull ? { context: { ...context, awaitingNull: false } } : {},
      },
    },
    invalid: {
      on: {
        MARK_INVALID: () => ({}),
        TYPE: ({ context, event }) =>
          context.draftFor === event.valueKey
            ? { context: { ...context, draft: event.text, awaitingNull: false } }
            : {
                target: "drafting",
                context: { draft: event.text, draftFor: event.valueKey, awaitingNull: false },
              },
        COMMIT_PARTIAL: ({ event }) =>
          event.draft === null
            ? {
                target: "clean",
                context: {
                  draft: null,
                  draftFor: event.valueKey,
                  awaitingNull: event.awaitingNull,
                },
              }
            : {
                target: event.invalid ? "invalid" : "drafting",
                context: {
                  draft: event.draft,
                  draftFor: event.valueKey,
                  awaitingNull: event.awaitingNull,
                },
              },
        CLEAR: ({ event }) => ({
          target: "clean",
          context: { draft: null, draftFor: event.valueKey, awaitingNull: false },
        }),
        SYNC_VALUE: ({ context, event }) => {
          if (context.awaitingNull && event.valueKey === "null") {
            return { context: { ...context, draftFor: event.valueKey, awaitingNull: false } };
          }
          return context.draftFor !== event.valueKey
            ? {
                target: "clean",
                context: { draft: null, draftFor: event.valueKey, awaitingNull: false },
              }
            : {};
        },
        SETTLE_PENDING: ({ context }) =>
          context.awaitingNull ? { context: { ...context, awaitingNull: false } } : {},
      },
    },
  },
});

export interface DatePickerReconcileContext {
  readonly pendingAnchor: ISODate | null;
  readonly revealExpectedKey: string | null;
  readonly closeReason: DatePickerOpenChangeReason | null;
}

export const datePickerReconcileMachine = setup({
  schemas: {
    context: types<DatePickerReconcileContext>(),
    events: {
      EXPECT_PARTIAL_NULL: types<{ readonly anchor: ISODate | null }>(),
      CLEAR_PARTIAL_NULL: types<{}>(),
      REQUEST_REVEAL: types<{ readonly expectedKey: string }>(),
      CLEAR_REVEAL: types<{}>(),
      REQUEST_CLOSE: types<{ readonly reason: DatePickerOpenChangeReason }>(),
      CLEAR_CLOSE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiDatePickerReconcile" as const,
  type: "parallel",
  context: {
    pendingAnchor: null,
    revealExpectedKey: null,
    closeReason: null,
  },
  states: {
    partialAnchor: {
      initial: "idle",
      states: {
        idle: {
          on: {
            EXPECT_PARTIAL_NULL: ({ context, event }) => ({
              target: "awaitingNull",
              context: { ...context, pendingAnchor: event.anchor },
            }),
            CLEAR_PARTIAL_NULL: () => ({}),
          },
        },
        awaitingNull: {
          on: {
            EXPECT_PARTIAL_NULL: ({ context, event }) => ({
              context: { ...context, pendingAnchor: event.anchor },
            }),
            CLEAR_PARTIAL_NULL: ({ context }) => ({
              target: "idle",
              context: { ...context, pendingAnchor: null },
            }),
          },
        },
      },
    },
    pendingReveal: {
      initial: "idle",
      states: {
        idle: {
          on: {
            REQUEST_REVEAL: ({ context, event }) => ({
              target: "awaiting",
              context: { ...context, revealExpectedKey: event.expectedKey },
            }),
            CLEAR_REVEAL: () => ({}),
          },
        },
        awaiting: {
          on: {
            REQUEST_REVEAL: ({ context, event }) => ({
              context: { ...context, revealExpectedKey: event.expectedKey },
            }),
            CLEAR_REVEAL: ({ context }) => ({
              target: "idle",
              context: { ...context, revealExpectedKey: null },
            }),
          },
        },
      },
    },
    pendingClose: {
      initial: "idle",
      states: {
        idle: {
          on: {
            REQUEST_CLOSE: ({ context, event }) => ({
              target: "closing",
              context: { ...context, closeReason: event.reason },
            }),
            CLEAR_CLOSE: () => ({}),
          },
        },
        closing: {
          on: {
            REQUEST_CLOSE: ({ context, event }) => ({
              context: { ...context, closeReason: event.reason },
            }),
            CLEAR_CLOSE: ({ context }) => ({
              target: "idle",
              context: { ...context, closeReason: null },
            }),
          },
        },
      },
    },
  },
});

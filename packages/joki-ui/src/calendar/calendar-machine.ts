import { setup, types } from "xstate";
import type { ISODate } from "../shared/date/index.js";

export interface CalendarMachineContext {
  readonly anchor: ISODate | null;
  readonly hover: ISODate | null;
  readonly focused: ISODate | null;
  readonly pendingDate: ISODate | null;
  readonly approved: ISODate | null;
  readonly refused: ISODate | null;
}

export const calendarMachine = setup({
  schemas: {
    context: types<CalendarMachineContext>(),
    events: {
      START_RANGE: types<{ readonly anchor: ISODate }>(),
      HOVER_DAY: types<{ readonly date: ISODate }>(),
      CLEAR_RANGE: types<{}>(),
      SYNC_VALUE: types<{}>(),
      NAVIGATE_TO: types<{ readonly date: ISODate }>(),
      FOCUS_LANDED: types<{ readonly date: ISODate }>(),
      FOCUS_SETTLED: types<{ readonly date: ISODate }>(),
      REFUSE_FOCUS: types<{ readonly date: ISODate }>(),
      CLEAR_REFUSED: types<{}>(),
      RESET_FOCUS: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiCalendar" as const,
  type: "parallel",
  context: {
    anchor: null,
    hover: null,
    focused: null,
    pendingDate: null,
    approved: null,
    refused: null,
  },
  states: {
    selection: {
      initial: "idle",
      states: {
        idle: {
          on: {
            START_RANGE: ({ context, event }) => ({
              target: "pickingRange",
              context: { ...context, anchor: event.anchor, hover: event.anchor },
            }),
            HOVER_DAY: () => ({}),
            CLEAR_RANGE: () => ({}),
            SYNC_VALUE: () => ({}),
          },
        },
        pickingRange: {
          on: {
            START_RANGE: ({ context, event }) => ({
              context: { ...context, anchor: event.anchor, hover: event.anchor },
            }),
            HOVER_DAY: ({ context, event }) =>
              context.hover === event.date ? {} : { context: { ...context, hover: event.date } },
            CLEAR_RANGE: ({ context }) => ({
              target: "idle",
              context: { ...context, anchor: null, hover: null },
            }),
            SYNC_VALUE: ({ context }) => ({
              target: "idle",
              context: { ...context, anchor: null, hover: null },
            }),
          },
        },
      },
    },
    focus: {
      initial: "idle",
      states: {
        idle: {
          on: {
            NAVIGATE_TO: ({ context, event }) => ({
              target: "pendingFocus",
              context: {
                ...context,
                focused: event.date,
                pendingDate: event.date,
                approved: event.date,
                refused: null,
              },
            }),
            FOCUS_LANDED: ({ context, event }) => ({
              context: {
                ...context,
                focused: event.date,
                approved: context.approved === event.date ? null : context.approved,
              },
            }),
            FOCUS_SETTLED: () => ({}),
            REFUSE_FOCUS: ({ context, event }) => ({
              context: { ...context, refused: event.date },
            }),
            CLEAR_REFUSED: ({ context }) =>
              context.refused === null ? {} : { context: { ...context, refused: null } },
            RESET_FOCUS: ({ context }) =>
              context.focused === null && context.approved === null && context.refused === null
                ? {}
                : {
                    context: {
                      ...context,
                      focused: null,
                      pendingDate: null,
                      approved: null,
                      refused: null,
                    },
                  },
          },
        },
        pendingFocus: {
          on: {
            NAVIGATE_TO: ({ context, event }) => ({
              context: {
                ...context,
                focused: event.date,
                pendingDate: event.date,
                approved: event.date,
                refused: null,
              },
            }),
            FOCUS_SETTLED: ({ context, event }) =>
              event.date !== context.pendingDate
                ? {}
                : {
                    target: "idle",
                    context: {
                      ...context,
                      focused: event.date,
                      pendingDate: null,
                      approved: context.approved === event.date ? null : context.approved,
                    },
                  },
            FOCUS_LANDED: ({ context, event }) => ({
              target: "idle",
              context: {
                ...context,
                focused: event.date,
                pendingDate: null,
                approved: context.approved === event.date ? null : context.approved,
              },
            }),
            REFUSE_FOCUS: ({ context, event }) => ({
              context: { ...context, refused: event.date },
            }),
            CLEAR_REFUSED: ({ context }) =>
              context.refused === null ? {} : { context: { ...context, refused: null } },
            RESET_FOCUS: ({ context }) => ({
              target: "idle",
              context: {
                ...context,
                focused: null,
                pendingDate: null,
                approved: null,
                refused: null,
              },
            }),
          },
        },
      },
    },
  },
});

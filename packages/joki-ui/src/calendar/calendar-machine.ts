import { setup, types } from "xstate";
import type { ISODate } from "../shared/date/index.js";

export interface CalendarMachineContext {
  readonly anchor: ISODate | null;
  readonly hover: ISODate | null;
  readonly focused: ISODate | null;
  readonly pendingDate: ISODate | null;
}

export const calendarMachine = setup({
  schemas: {
    context: types<CalendarMachineContext>(),
    events: {
      START_RANGE: types<{ readonly anchor: ISODate }>(),
      HOVER_DAY: types<{ readonly date: ISODate }>(),
      CLEAR_RANGE: types<{}>(),
      NAVIGATE_TO: types<{ readonly date: ISODate }>(),
      FOCUS_LANDED: types<{ readonly date: ISODate }>(),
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
              },
            }),
            FOCUS_LANDED: ({ context, event }) =>
              context.focused === event.date
                ? {}
                : { context: { ...context, focused: event.date } },
            RESET_FOCUS: ({ context }) =>
              context.focused === null ? {} : { context: { ...context, focused: null } },
          },
        },
        pendingFocus: {
          on: {
            NAVIGATE_TO: ({ context, event }) => ({
              context: {
                ...context,
                focused: event.date,
                pendingDate: event.date,
              },
            }),
            FOCUS_LANDED: ({ context, event }) => ({
              target: "idle",
              context: {
                ...context,
                focused: event.date,
                pendingDate: null,
              },
            }),
            RESET_FOCUS: ({ context }) => ({
              target: "idle",
              context: {
                ...context,
                focused: null,
                pendingDate: null,
              },
            }),
          },
        },
      },
    },
  },
});

import { setup, types } from "xstate";
import {
  emptyFields,
  type EditableSegmentType,
  type SegmentedBuffer,
  type SegmentedFields,
} from "./segmented-model.js";

export interface SegmentedMachineContext {
  readonly fields: SegmentedFields;
  readonly fieldsFor: string;
  readonly buffer: SegmentedBuffer | null;
  readonly advancedTo: EditableSegmentType | null;
}

const SYNCED_CONTEXT: SegmentedMachineContext = {
  fields: emptyFields(),
  fieldsFor: "",
  buffer: null,
  advancedTo: null,
};

const noop = () => ({});

export const segmentedMachine = setup({
  schemas: {
    context: types<SegmentedMachineContext>(),
    events: {
      EDIT_BUFFER: types<{
        readonly fields: SegmentedFields;
        readonly fieldsFor: string;
        readonly buffer: SegmentedBuffer;
      }>(),
      EDIT_COMMIT: types<{
        readonly fields: SegmentedFields;
        readonly fieldsFor: string;
        readonly advancedTo: EditableSegmentType | null;
      }>(),
      CONSUME_SEPARATOR: types<{}>(),
      CLEAR_ADVANCED: types<{}>(),
      FINISH: types<{
        readonly fields: SegmentedFields;
        readonly fieldsFor: string;
      }>(),
      BLUR: types<{}>(),
      SYNC_EXTERNAL: types<{}>(),
      RESET: types<{}>(),
      SET_VALUE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiSegmentedDateTime" as const,
  initial: "synced",
  context: SYNCED_CONTEXT,
  states: {
    synced: {
      on: {
        EDIT_BUFFER: ({ event }) => ({
          target: "editing.buffering",
          context: {
            fields: event.fields,
            fieldsFor: event.fieldsFor,
            buffer: event.buffer,
            advancedTo: null,
          },
        }),
        EDIT_COMMIT: ({ event }) => ({
          target: event.advancedTo !== null ? "editing.justAdvanced" : "editing.idle",
          context: {
            fields: event.fields,
            fieldsFor: event.fieldsFor,
            buffer: null,
            advancedTo: event.advancedTo,
          },
        }),
        CONSUME_SEPARATOR: noop,
        CLEAR_ADVANCED: noop,
        FINISH: noop,
        BLUR: noop,
        SYNC_EXTERNAL: noop,
        RESET: noop,
        SET_VALUE: noop,
      },
    },
    editing: {
      initial: "idle",
      on: {
        SYNC_EXTERNAL: () => ({ target: "synced", context: SYNCED_CONTEXT }),
        RESET: () => ({ target: "synced", context: SYNCED_CONTEXT }),
        SET_VALUE: () => ({ target: "synced", context: SYNCED_CONTEXT }),
        EDIT_BUFFER: ({ event }) => ({
          target: ".buffering",
          context: {
            fields: event.fields,
            fieldsFor: event.fieldsFor,
            buffer: event.buffer,
            advancedTo: null,
          },
        }),
        EDIT_COMMIT: ({ event }) => ({
          target: event.advancedTo !== null ? ".justAdvanced" : ".idle",
          context: {
            fields: event.fields,
            fieldsFor: event.fieldsFor,
            buffer: null,
            advancedTo: event.advancedTo,
          },
        }),
      },
      states: {
        idle: {
          on: {
            CONSUME_SEPARATOR: noop,
            CLEAR_ADVANCED: noop,
            FINISH: noop,
            BLUR: noop,
          },
        },
        buffering: {
          on: {
            CONSUME_SEPARATOR: noop,
            CLEAR_ADVANCED: noop,
            FINISH: ({ event }) => ({
              target: "idle",
              context: {
                fields: event.fields,
                fieldsFor: event.fieldsFor,
                buffer: null,
                advancedTo: null,
              },
            }),
            BLUR: ({ context }) => ({
              target: "idle",
              context: {
                ...context,
                buffer: null,
                advancedTo: null,
              },
            }),
          },
        },
        justAdvanced: {
          on: {
            CONSUME_SEPARATOR: ({ context }) => ({
              target: "idle",
              context: {
                ...context,
                advancedTo: null,
              },
            }),
            CLEAR_ADVANCED: ({ context }) => ({
              target: "idle",
              context: {
                ...context,
                advancedTo: null,
              },
            }),
            FINISH: ({ context }) => ({
              target: "idle",
              context: {
                ...context,
                advancedTo: null,
              },
            }),
            BLUR: ({ context }) => ({
              target: "idle",
              context: {
                ...context,
                advancedTo: null,
              },
            }),
          },
        },
      },
    },
  },
});

import { nextTick } from "vue";
import { createCallbackLogic, setup, types } from "xstate";
import {
  emptyFields,
  type EditableSegmentType,
  type SegmentedBuffer,
  type SegmentedFields,
} from "./segmented-model.js";

export interface SegmentedMachineInput {
  readonly onControlledReconcile: (requested: string | null) => void;
}

export interface SegmentedMachineContext {
  readonly fields: SegmentedFields;
  readonly fieldsFor: string;
  readonly buffer: SegmentedBuffer | null;
  readonly advancedTo: EditableSegmentType | null;
  readonly pendingValue: string | null;
  readonly onControlledReconcile: (requested: string | null) => void;
}

const SYNCED_EDIT_FIELDS = {
  fields: emptyFields(),
  fieldsFor: "",
  buffer: null,
  advancedTo: null,
} as const;

const noop = () => ({});

const awaitNextTickActor = createCallbackLogic<{ type: never }>(({ sendBack }) => {
  let active = true;
  void nextTick()
    .then(() => nextTick())
    .then(() => {
      if (active) sendBack({ type: "CONTROLLED_TIMEOUT" });
    });
  return () => {
    active = false;
  };
});

export const segmentedMachine = setup({
  schemas: {
    input: types<SegmentedMachineInput>(),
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
      SYNC_EXTERNAL: types<{}>(),
      SET_VALUE: types<{}>(),
      REQUEST_CONTROLLED: types<{ readonly value: string | null }>(),
      SETTLE_CONTROLLED: types<{}>(),
      CONTROLLED_TIMEOUT: types<{}>(),
    },
  },
  actors: {
    awaitNextTick: awaitNextTickActor,
  },
  actions: {
    notifyControlledReconcile: ({ context }: { context: SegmentedMachineContext }) => {
      context.onControlledReconcile(context.pendingValue);
    },
  },
}).createMachine({
  id: "jokiSegmentedDateTime" as const,
  type: "parallel",
  context: ({ input }) => ({
    ...SYNCED_EDIT_FIELDS,
    pendingValue: null,
    onControlledReconcile: input.onControlledReconcile,
  }),
  states: {
    editing: {
      initial: "synced",
      states: {
        synced: {
          on: {
            EDIT_BUFFER: ({ context, event }) => ({
              target: "active.buffering",
              context: {
                ...context,
                fields: event.fields,
                fieldsFor: event.fieldsFor,
                buffer: event.buffer,
                advancedTo: null,
              },
            }),
            EDIT_COMMIT: ({ context, event }) => ({
              target: event.advancedTo !== null ? "active.justAdvanced" : "active.idle",
              context: {
                ...context,
                fields: event.fields,
                fieldsFor: event.fieldsFor,
                buffer: null,
                advancedTo: event.advancedTo,
              },
            }),
            CONSUME_SEPARATOR: noop,
            CLEAR_ADVANCED: noop,
            SYNC_EXTERNAL: noop,
            SET_VALUE: noop,
          },
        },
        active: {
          initial: "idle",
          on: {
            SYNC_EXTERNAL: ({ context }) => ({
              target: "synced",
              context: { ...context, ...SYNCED_EDIT_FIELDS },
            }),
            SET_VALUE: ({ context }) => ({
              target: "synced",
              context: { ...context, ...SYNCED_EDIT_FIELDS },
            }),
            EDIT_BUFFER: ({ context, event }) => ({
              target: ".buffering",
              context: {
                ...context,
                fields: event.fields,
                fieldsFor: event.fieldsFor,
                buffer: event.buffer,
                advancedTo: null,
              },
            }),
            EDIT_COMMIT: ({ context, event }) => ({
              target: event.advancedTo !== null ? ".justAdvanced" : ".idle",
              context: {
                ...context,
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
              },
            },
            buffering: {
              on: {
                CONSUME_SEPARATOR: noop,
                CLEAR_ADVANCED: noop,
              },
            },
            justAdvanced: {
              on: {
                CONSUME_SEPARATOR: ({ context }) => ({
                  target: "idle",
                  context: { ...context, advancedTo: null },
                }),
                CLEAR_ADVANCED: ({ context }) => ({
                  target: "idle",
                  context: { ...context, advancedTo: null },
                }),
              },
            },
          },
        },
      },
    },
    controlledSync: {
      initial: "settled",
      states: {
        settled: {
          on: {
            REQUEST_CONTROLLED: ({ context, event }) => ({
              target: "pending",
              context: { ...context, pendingValue: event.value },
            }),
            SETTLE_CONTROLLED: noop,
            CONTROLLED_TIMEOUT: noop,
          },
        },
        pending: {
          invoke: { src: "awaitNextTick" },
          on: {
            REQUEST_CONTROLLED: ({ context, event }) => ({
              target: "pending",
              reenter: true,
              context: { ...context, pendingValue: event.value },
            }),
            SETTLE_CONTROLLED: ({ context }) => ({
              target: "settled",
              context: { ...context, pendingValue: null },
            }),
            CONTROLLED_TIMEOUT: (args, enq) => {
              enq(args.actions.notifyControlledReconcile, args);
              return {
                target: "settled",
                context: { ...args.context, pendingValue: null },
              };
            },
          },
        },
      },
    },
  },
});

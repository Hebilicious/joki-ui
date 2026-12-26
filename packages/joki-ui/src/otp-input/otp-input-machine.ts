import { nextTick } from "vue";
import { createCallbackLogic, setup, types } from "xstate";
import type { OtpSelection } from "./otp-input-model.js";

export interface OtpInputMachineInput {
  readonly initialValue: string;
  readonly onOwnerSettled: () => void;
}

export interface OtpInputMachineContext {
  readonly onOwnerSettled: () => void;
  readonly uncontrolledValue: string;
  readonly selection: OtpSelection;
  readonly lastPointerType: string;
}

const noop = () => ({});

const awaitNextTickActor = createCallbackLogic<{ type: never }>(({ sendBack }) => {
  let active = true;
  void nextTick().then(() => {
    if (active) sendBack({ type: "OWNER_SETTLED" });
  });
  return () => {
    active = false;
  };
});

export const otpInputMachine = setup({
  schemas: {
    input: types<OtpInputMachineInput>(),
    context: types<OtpInputMachineContext>(),
    events: {
      FOCUS: types<{ readonly selection: OtpSelection }>(),
      BLUR: types<{}>(),
      DELETE_INPUT: types<{}>(),
      NON_DELETE_INPUT: types<{}>(),
      KEY_MOVE: types<{}>(),
      PRESS_SLOT: types<{}>(),
      COMPOSITION_START: types<{}>(),
      COMPOSITION_END: types<{}>(),
      SET_SELECTION: types<{ readonly selection: OtpSelection }>(),
      SET_UNCONTROLLED_VALUE: types<{ readonly value: string }>(),
      SET_POINTER_TYPE: types<{ readonly pointerType: string }>(),
      AWAIT_OWNER: types<{}>(),
      OWNER_SETTLED: types<{}>(),
    },
  },
  actors: {
    awaitNextTick: awaitNextTickActor,
  },
  actions: {
    notifyOwnerSettled: ({ context }: { context: OtpInputMachineContext }) => {
      context.onOwnerSettled();
    },
  },
}).createMachine({
  id: "jokiOtpInput" as const,
  type: "parallel",
  context: ({ input }) => ({
    onOwnerSettled: input.onOwnerSettled,
    uncontrolledValue: input.initialValue,
    selection: { start: 0, end: 0 },
    lastPointerType: "",
  }),
  on: {
    SET_SELECTION: ({ context, event }) => ({
      context: { ...context, selection: event.selection },
    }),
    SET_UNCONTROLLED_VALUE: ({ context, event }) => ({
      context: { ...context, uncontrolledValue: event.value },
    }),
    SET_POINTER_TYPE: ({ context, event }) => ({
      context: { ...context, lastPointerType: event.pointerType },
    }),
  },
  states: {
    interaction: {
      initial: "blurred",
      states: {
        blurred: {
          on: {
            FOCUS: ({ context, event }) => ({
              target: "focused",
              context: { ...context, selection: event.selection },
            }),
            BLUR: noop,
            DELETE_INPUT: noop,
            NON_DELETE_INPUT: noop,
            KEY_MOVE: noop,
            PRESS_SLOT: noop,
            COMPOSITION_START: noop,
            COMPOSITION_END: noop,
          },
        },
        focused: {
          initial: "ready",
          on: {
            FOCUS: ({ context, event }) => ({
              context: { ...context, selection: event.selection },
            }),
            BLUR: () => ({ target: "blurred" }),
          },
          states: {
            ready: {
              on: {
                DELETE_INPUT: () => ({ target: "afterDelete" }),
                COMPOSITION_START: () => ({ target: "composing" }),
                NON_DELETE_INPUT: noop,
                KEY_MOVE: noop,
                PRESS_SLOT: noop,
                COMPOSITION_END: noop,
              },
            },
            afterDelete: {
              on: {
                NON_DELETE_INPUT: () => ({ target: "ready" }),
                KEY_MOVE: () => ({ target: "ready" }),
                PRESS_SLOT: () => ({ target: "ready" }),
                COMPOSITION_START: () => ({ target: "composing" }),
                DELETE_INPUT: noop,
                COMPOSITION_END: noop,
              },
            },
            composing: {
              on: {
                COMPOSITION_END: () => ({ target: "ready" }),
                COMPOSITION_START: noop,
                DELETE_INPUT: noop,
                NON_DELETE_INPUT: noop,
                KEY_MOVE: noop,
                PRESS_SLOT: noop,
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
            AWAIT_OWNER: () => ({ target: "awaitingOwner" }),
            OWNER_SETTLED: noop,
          },
        },
        awaitingOwner: {
          invoke: { src: "awaitNextTick" },
          on: {
            AWAIT_OWNER: () => ({ target: "awaitingOwner", reenter: true }),
            OWNER_SETTLED: (args, enq) => {
              enq(args.actions.notifyOwnerSettled, args);
              return { target: "settled" };
            },
          },
        },
      },
    },
  },
});

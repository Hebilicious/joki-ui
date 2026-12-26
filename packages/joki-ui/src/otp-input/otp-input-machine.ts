import { nextTick } from "vue";
import { createCallbackLogic, setup, types } from "xstate";

export interface OtpInputMachineInput {
  readonly onOwnerSettled: () => void;
}

export interface OtpInputMachineContext {
  readonly onOwnerSettled: () => void;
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
      FOCUS: types<{}>(),
      BLUR: types<{}>(),
      DELETE_INPUT: types<{}>(),
      CLEAR_DELETE: types<{}>(),
      COMPOSITION_START: types<{}>(),
      COMPOSITION_END: types<{}>(),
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
  }),
  states: {
    interaction: {
      initial: "blurred",
      on: {
        FOCUS: noop,
        BLUR: noop,
        DELETE_INPUT: noop,
        CLEAR_DELETE: noop,
        COMPOSITION_START: noop,
        COMPOSITION_END: noop,
      },
      states: {
        blurred: {
          on: {
            FOCUS: () => ({ target: "focused" }),
          },
        },
        focused: {
          initial: "ready",
          on: {
            BLUR: () => ({ target: "blurred" }),
          },
          states: {
            ready: {
              on: {
                DELETE_INPUT: () => ({ target: "afterDelete" }),
                COMPOSITION_START: () => ({ target: "composing" }),
              },
            },
            afterDelete: {
              on: {
                CLEAR_DELETE: () => ({ target: "ready" }),
                COMPOSITION_START: () => ({ target: "composing" }),
              },
            },
            composing: {
              on: {
                COMPOSITION_END: () => ({ target: "ready" }),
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

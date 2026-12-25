// Explicit state machine for JokiInput's composition and form-reset lifecycles:
// defers external controlled DOM writes during active IME composition, and reconciles
// controlled values when a form `@reset` handler updates `v-model` before native reset runs.
import { setup, types } from "xstate";

export interface InputMachineInput {
  readonly onReset: () => void;
  readonly onResetReconcile: () => void;
}

export interface InputMachineContext extends InputMachineInput {
  readonly resetEvents: readonly Event[];
}

export const inputMachine = setup({
  schemas: {
    input: types<InputMachineInput>(),
    context: types<InputMachineContext>(),
    events: {
      COMPOSITION_START: types<{}>(),
      COMPOSITION_END: types<{}>(),
      RESET_SCHEDULED: types<{ readonly event: Event }>(),
      MODEL_CHANGE: types<{}>(),
      USER_EDIT: types<{}>(),
    },
  },
  actions: {
    applyReset: ({ context }: { context: InputMachineContext }) => {
      if (context.resetEvents.some((event) => !event.defaultPrevented)) {
        context.onReset();
      }
    },
    reconcileReset: ({ context }: { context: InputMachineContext }) => {
      if (context.resetEvents.some((event) => !event.defaultPrevented)) {
        context.onResetReconcile();
      }
    },
  },
}).createMachine({
  id: "jokiInput" as const,
  type: "parallel",
  context: ({ input }) => ({
    onReset: input.onReset,
    onResetReconcile: input.onResetReconcile,
    resetEvents: [],
  }),
  states: {
    composition: {
      initial: "idle",
      states: {
        idle: {
          on: {
            COMPOSITION_START: { target: "composing" },
            COMPOSITION_END: () => ({}),
          },
        },
        composing: {
          on: {
            COMPOSITION_START: () => ({}),
            COMPOSITION_END: { target: "idle" },
          },
        },
      },
    },
    reset: {
      initial: "idle",
      states: {
        idle: {
          on: {
            RESET_SCHEDULED: ({ context, event }) => ({
              target: "pending",
              context: { ...context, resetEvents: [event.event] },
            }),
            MODEL_CHANGE: () => ({}),
            USER_EDIT: () => ({}),
          },
        },
        pending: {
          after: {
            0: (args, enq) => {
              enq(args.actions.applyReset, args);
              return {
                target: "idle",
                context: { ...args.context, resetEvents: [] },
              };
            },
          },
          on: {
            RESET_SCHEDULED: ({ context, event }) => ({
              target: "pending",
              reenter: true,
              context: { ...context, resetEvents: [...context.resetEvents, event.event] },
            }),
            MODEL_CHANGE: { target: "overridden" },
            USER_EDIT: ({ context }) => ({
              target: "idle",
              context: { ...context, resetEvents: [] },
            }),
          },
        },
        overridden: {
          after: {
            0: (args, enq) => {
              enq(args.actions.reconcileReset, args);
              return {
                target: "idle",
                context: { ...args.context, resetEvents: [] },
              };
            },
          },
          on: {
            RESET_SCHEDULED: ({ context, event }) => ({
              target: "pending",
              reenter: true,
              context: { ...context, resetEvents: [...context.resetEvents, event.event] },
            }),
            MODEL_CHANGE: () => ({}),
            USER_EDIT: ({ context }) => ({
              target: "idle",
              context: { ...context, resetEvents: [] },
            }),
          },
        },
      },
    },
  },
});

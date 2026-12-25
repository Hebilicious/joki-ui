// Explicit IME composition state machine for JokiInput: defers controlled DOM writes during
// active composition and tracks whether compositionend should commit new text or reconcile
// a deferred model value.
import { setup, types } from "xstate";

export interface InputCompositionContext {
  readonly composedValue: string | null;
  readonly hadInput: boolean;
  readonly deferredModelSync: boolean;
}

export const inputCompositionMachine = setup({
  schemas: {
    context: types<InputCompositionContext>(),
    events: {
      START: types<{ readonly value: string }>(),
      ACCEPTED_INPUT: types<{ readonly value: string }>(),
      DEFER_MODEL: types<{}>(),
      END: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiInputComposition" as const,
  initial: "idle",
  context: {
    composedValue: null,
    hadInput: false,
    deferredModelSync: false,
  },
  states: {
    idle: {
      on: {
        START: ({ event }) => ({
          target: "composing",
          context: { composedValue: event.value, hadInput: false, deferredModelSync: false },
        }),
        ACCEPTED_INPUT: () => ({}),
        DEFER_MODEL: () => ({}),
        END: () => ({}),
      },
    },
    composing: {
      on: {
        START: () => ({}),
        ACCEPTED_INPUT: ({ context, event }) => ({
          context: { ...context, composedValue: event.value, hadInput: true },
        }),
        DEFER_MODEL: ({ context }) => ({
          context: { ...context, deferredModelSync: true },
        }),
        END: () => ({
          target: "idle",
          context: { composedValue: null, hadInput: false, deferredModelSync: false },
        }),
      },
    },
  },
});

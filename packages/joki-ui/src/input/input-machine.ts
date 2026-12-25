// Explicit IME composition state machine for JokiInput: defers controlled DOM writes during
// active composition and records the composed value so compositionend reconciles without re-emitting.
import { setup, types } from "xstate";

export interface InputCompositionContext {
  readonly composedValue: string | null;
}

export const inputCompositionMachine = setup({
  schemas: {
    context: types<InputCompositionContext>(),
    events: {
      START: types<{ readonly value: string }>(),
      ACCEPTED_INPUT: types<{ readonly value: string }>(),
      END: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiInputComposition" as const,
  initial: "idle",
  context: {
    composedValue: null,
  },
  states: {
    idle: {
      on: {
        START: ({ event }) => ({
          target: "composing",
          context: { composedValue: event.value },
        }),
        END: () => ({}),
      },
    },
    composing: {
      on: {
        ACCEPTED_INPUT: ({ event }) => ({
          context: { composedValue: event.value },
        }),
        END: () => ({
          target: "idle",
          context: { composedValue: null },
        }),
      },
    },
  },
});

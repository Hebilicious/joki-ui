import { setup, types } from "xstate";

export interface PendingEdit {
  readonly typed: string;
  readonly selectionEnd: number;
}

export interface TextareaEditContext {
  readonly pending: PendingEdit | null;
}

export const textareaEditMachine = setup({
  schemas: {
    context: types<TextareaEditContext>(),
    events: {
      INPUT: types<PendingEdit>(),
      COMPOSITION_START: types<{}>(),
      COMPOSITION_END: types<PendingEdit>(),
      SETTLE: types<{}>(),
      RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiTextareaEdit" as const,
  initial: "idle",
  context: { pending: null },
  on: {
    COMPOSITION_START: () => ({
      target: ".composing",
      context: { pending: null },
    }),
    COMPOSITION_END: ({ event }) => ({
      target: ".reconciling",
      context: { pending: { typed: event.typed, selectionEnd: event.selectionEnd } },
    }),
    SETTLE: () => ({}),
    RESET: () => ({
      target: ".idle",
      context: { pending: null },
    }),
  },
  states: {
    idle: {
      on: {
        INPUT: ({ event }) => ({
          target: "reconciling",
          context: { pending: { typed: event.typed, selectionEnd: event.selectionEnd } },
        }),
      },
    },
    reconciling: {
      on: {
        INPUT: ({ event }) => ({
          target: "reconciling",
          context: { pending: { typed: event.typed, selectionEnd: event.selectionEnd } },
        }),
        SETTLE: () => ({
          target: "idle",
          context: { pending: null },
        }),
      },
    },
    composing: {},
  },
});

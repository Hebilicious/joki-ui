import { setup, types } from "xstate";

export interface AlertDialogModelInput {
  readonly dismissible: boolean;
}

export interface AlertDialogModelContext {
  readonly dismissible: boolean;
  readonly closedFocus: "initial" | "trigger";
}

export const alertDialogModel = setup({
  schemas: {
    input: types<AlertDialogModelInput>(),
    context: types<AlertDialogModelContext>(),
    events: {
      TRIGGER_CLICK: types<{}>(),
      MODEL_OPEN: types<{}>(),
      MODEL_CLOSE: types<{}>(),
      CLOSE_BUTTON: types<{}>(),
      ESCAPE: types<{}>(),
      SCRIPT_CLOSE: types<{}>(),
      PRESS_BACKDROP: types<{}>(),
      CLICK_BACKDROP: types<{}>(),
      DRAG_INSIDE_TO_BACKDROP: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiAlertDialogWidget" as const,
  initial: "closed",
  context: ({ input }) => ({ dismissible: input.dismissible, closedFocus: "initial" }),
  states: {
    closed: {
      on: {
        TRIGGER_CLICK: () => ({ target: "open" }),
        MODEL_OPEN: () => ({ target: "open" }),
      },
    },
    open: {
      initial: "focusedCancel",
      on: {
        MODEL_CLOSE: ({ context }) => ({ target: "closed", context: { ...context, closedFocus: "trigger" } }),
        CLOSE_BUTTON: ({ context }) => ({ target: "closed", context: { ...context, closedFocus: "trigger" } }),
        SCRIPT_CLOSE: ({ context }) => ({ target: "closed", context: { ...context, closedFocus: "trigger" } }),
        ESCAPE: ({ context }) =>
          context.dismissible ? { target: "closed", context: { ...context, closedFocus: "trigger" } } : undefined,
        PRESS_BACKDROP: () => ({}),
        CLICK_BACKDROP: () => ({}),
        DRAG_INSIDE_TO_BACKDROP: () => ({ target: ".inside" }),
      },
      states: {
        focusedCancel: {},
        inside: {},
      },
    },
  },
});

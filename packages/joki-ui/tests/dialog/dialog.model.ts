import { setup, types } from "xstate";

export interface DialogModelInput {
  readonly dismissible: boolean;
}

export interface DialogModelContext {
  readonly dismissible: boolean;
  /** Where focus sits when the dialog is closed. */
  readonly closedFocus: "initial" | "trigger";
}

/**
 * Behavioral specification for a rendered `<JokiDialog>` with a trigger and controlled `v-model:open`.
 *
 * Models the user-observable contract:
 * - Opening via trigger click or controlled `v-model:open = true` opens the `<dialog>` and moves focus inside.
 * - Closing via Close part, controlled `v-model:open = false`, Escape (when dismissible), or a complete
 *   backdrop press+click (when dismissible) closes the `<dialog>`, syncs `v-model:open = false`, and returns
 *   focus to the trigger.
 * - A press starting inside the dialog (including a drag ending on the backdrop) resets any backdrop press so
 *   a backdrop click does not dismiss the dialog.
 * - Closing during a backdrop press forgets the press before the next opening.
 */
export const dialogModel = setup({
  schemas: {
    input: types<DialogModelInput>(),
    context: types<DialogModelContext>(),
    events: {
      TRIGGER_CLICK: types<{}>(),
      MODEL_OPEN: types<{}>(),
      MODEL_CLOSE: types<{}>(),
      CLOSE_BUTTON: types<{}>(),
      ESCAPE: types<{}>(),
      SCRIPT_CLOSE: types<{}>(),
      PRESS_BACKDROP: types<{}>(),
      PRESS_INSIDE: types<{}>(),
      CLICK_BACKDROP: types<{}>(),
      CLICK_INSIDE: types<{}>(),
      DRAG_INSIDE_TO_BACKDROP: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiDialogWidget" as const,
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
      initial: "idle",
      on: {
        MODEL_CLOSE: ({ context }) => ({ target: "closed", context: { ...context, closedFocus: "trigger" } }),
        CLOSE_BUTTON: ({ context }) => ({ target: "closed", context: { ...context, closedFocus: "trigger" } }),
        SCRIPT_CLOSE: ({ context }) => ({ target: "closed", context: { ...context, closedFocus: "trigger" } }),
        ESCAPE: ({ context }) =>
          context.dismissible ? { target: "closed", context: { ...context, closedFocus: "trigger" } } : undefined,
        PRESS_BACKDROP: () => ({ target: ".backdropPressed" }),
        PRESS_INSIDE: () => ({ target: ".idle" }),
        CLICK_INSIDE: () => ({ target: ".idle" }),
        DRAG_INSIDE_TO_BACKDROP: () => ({ target: ".idle" }),
      },
      states: {
        idle: {},
        backdropPressed: {
          on: {
            CLICK_BACKDROP: ({ context }) =>
              context.dismissible
                ? { target: "#jokiDialogWidget.closed", context: { ...context, closedFocus: "trigger" } }
                : { target: "idle" },
          },
        },
      },
    },
  },
});

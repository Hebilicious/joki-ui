import { setup, types } from "xstate";

export interface DrawerModelInput {
  readonly dismissible: boolean;
}

export interface DrawerModelContext {
  readonly dismissible: boolean;
  readonly closedFocus: "initial" | "trigger";
}

export const drawerModel = setup({
  schemas: {
    input: types<DrawerModelInput>(),
    context: types<DrawerModelContext>(),
    events: {
      TRIGGER_CLICK: types<{}>(),
      MODEL_OPEN: types<{}>(),
      MODEL_CLOSE: types<{}>(),
      CLOSE_BUTTON: types<{}>(),
      ESCAPE: types<{}>(),
      PRESS_BACKDROP: types<{}>(),
      PRESS_INSIDE: types<{}>(),
      CLICK_BACKDROP: types<{}>(),
      SWIPE_DISMISS: types<{}>(),
      SWIPE_SHORT: types<{}>(),
      SWIPE_CANCEL: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiDrawerWidget" as const,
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
        ESCAPE: ({ context }) =>
          context.dismissible ? { target: "closed", context: { ...context, closedFocus: "trigger" } } : undefined,
        PRESS_BACKDROP: () => ({ target: ".backdropPressed" }),
        PRESS_INSIDE: () => ({ target: ".idle" }),
        SWIPE_DISMISS: ({ context }) =>
          context.dismissible ? { target: "closed", context: { ...context, closedFocus: "trigger" } } : { target: ".idle" },
        SWIPE_SHORT: () => ({ target: ".idle" }),
        SWIPE_CANCEL: () => ({ target: ".idle" }),
      },
      states: {
        idle: {},
        backdropPressed: {
          on: {
            CLICK_BACKDROP: ({ context }) =>
              context.dismissible
                ? { target: "#jokiDrawerWidget.closed", context: { ...context, closedFocus: "trigger" } }
                : { target: "idle" },
          },
        },
      },
    },
  },
});

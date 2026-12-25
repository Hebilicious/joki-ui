import { setup, types } from "xstate";

export interface PasswordInputModelContext {
  readonly value: string;
  readonly defaultValue: string;
  readonly visible: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly focusTarget: "none" | "input" | "toggle";
}

export const passwordInputModel = setup({
  schemas: {
    context: types<PasswordInputModelContext>(),
    events: {
      TYPE: types<{ readonly text: string }>(),
      CLICK_CONTAINER: types<{}>(),
      CLICK_TOGGLE_POINTER: types<{}>(),
      PRESS_TOGGLE_SPACE: types<{}>(),
      MODEL_SET: types<{ readonly value: string }>(),
      VISIBLE_SET: types<{ readonly value: boolean }>(),
      SET_DISABLED: types<{ readonly value: boolean }>(),
      SET_READONLY: types<{ readonly value: boolean }>(),
      FORM_SUBMIT: types<{}>(),
      FORM_RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiPasswordInputWidget" as const,
  initial: "ready",
  context: {
    value: "",
    defaultValue: "init",
    visible: false,
    disabled: false,
    readonly: false,
    focusTarget: "none",
  },
  states: {
    ready: {
      on: {
        TYPE: ({ context, event }) => ({
          context: context.disabled
            ? context
            : context.readonly
              ? { ...context, focusTarget: "input" }
              : { ...context, value: context.value + event.text, focusTarget: "input" },
        }),
        CLICK_CONTAINER: ({ context }) => ({
          context: context.disabled ? context : { ...context, focusTarget: "input" },
        }),
        CLICK_TOGGLE_POINTER: ({ context }) => ({
          context: context.disabled
            ? context
            : { ...context, visible: !context.visible, focusTarget: "input" },
        }),
        PRESS_TOGGLE_SPACE: ({ context }) => ({
          context: context.disabled
            ? context
            : { ...context, visible: !context.visible, focusTarget: "toggle" },
        }),
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, value: event.value },
        }),
        VISIBLE_SET: ({ context, event }) => ({
          context: { ...context, visible: event.value },
        }),
        SET_DISABLED: ({ context, event }) => ({
          context: {
            ...context,
            disabled: event.value,
            focusTarget: event.value ? "none" : context.focusTarget,
          },
        }),
        SET_READONLY: ({ context, event }) => ({
          context: { ...context, readonly: event.value },
        }),
        FORM_SUBMIT: ({ context }) => ({
          context: { ...context, visible: false, focusTarget: "none" },
        }),
        FORM_RESET: ({ context }) => ({
          context: { ...context, value: context.defaultValue, visible: false, focusTarget: "none" },
        }),
      },
    },
  },
});

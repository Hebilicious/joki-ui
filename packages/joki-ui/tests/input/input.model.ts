import { setup, types } from "xstate";

export interface InputModelContext {
  readonly value: string;
  readonly defaultValue: string;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly focused: boolean;
}

export const inputModel = setup({
  schemas: {
    context: types<InputModelContext>(),
    events: {
      TYPE: types<{ readonly text: string }>(),
      CLICK_ADORNMENT: types<{}>(),
      CLICK_CLEAR: types<{}>(),
      PRESS_ESCAPE: types<{}>(),
      MODEL_SET: types<{ readonly value: string }>(),
      IME_EXTERNAL_MODEL: types<{ readonly externalValue: string }>(),
      SET_DISABLED: types<{ readonly value: boolean }>(),
      SET_READONLY: types<{ readonly value: boolean }>(),
      FORM_RESET: types<{}>(),
      FORM_RESET_OVERRIDE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiInputWidget" as const,
  initial: "ready",
  context: {
    value: "",
    defaultValue: "init",
    disabled: false,
    readonly: false,
    focused: false,
  },
  states: {
    ready: {
      on: {
        TYPE: ({ context, event }) => ({
          context: context.disabled
            ? context
            : context.readonly
              ? { ...context, focused: true }
              : { ...context, value: context.value + event.text, focused: true },
        }),
        CLICK_ADORNMENT: ({ context }) => ({
          context: context.disabled ? context : { ...context, focused: true },
        }),
        CLICK_CLEAR: ({ context }) => ({
          context:
            context.disabled || context.readonly || context.value === ""
              ? context
              : { ...context, value: "", focused: true },
        }),
        PRESS_ESCAPE: ({ context }) => ({
          context: context.disabled
            ? context
            : {
                ...context,
                value: context.readonly ? context.value : "",
                focused: true,
              },
        }),
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, value: event.value },
        }),
        IME_EXTERNAL_MODEL: ({ context, event }) => ({
          context: { ...context, value: event.externalValue },
        }),
        SET_DISABLED: ({ context, event }) => ({
          context: {
            ...context,
            disabled: event.value,
            focused: event.value ? false : context.focused,
          },
        }),
        SET_READONLY: ({ context, event }) => ({
          context: { ...context, readonly: event.value },
        }),
        FORM_RESET: ({ context }) => ({
          context: { ...context, value: context.defaultValue },
        }),
        FORM_RESET_OVERRIDE: ({ context }) => ({
          context: { ...context, value: context.value === "custom" ? "alt" : "custom" },
        }),
      },
    },
  },
});

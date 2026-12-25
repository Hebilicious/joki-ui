import { setup, types } from "xstate";

export interface SwitchModelContext {
  readonly checked: boolean;
  readonly initial: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly submits: number;
}

/**
 * Behavioral specification for a rendered `<JokiSwitch>` inside a `<form>` with controlled `v-model`.
 *
 * - Clicking the switch, clicking its label, or pressing Space toggles `checked` unless disabled or readonly.
 * - Pressing Enter never toggles `checked`, and submits the owning form unless disabled.
 * - External `v-model` updates always update `checked` (even when disabled or readonly).
 * - Resetting the form restores `checked` to `initial`.
 */
export const switchModel = setup({
  schemas: {
    context: types<SwitchModelContext>(),
    events: {
      CLICK: types<{}>(),
      CLICK_LABEL: types<{}>(),
      PRESS_SPACE: types<{}>(),
      PRESS_ENTER: types<{}>(),
      MODEL_SET: types<{ value: boolean }>(),
      SET_DISABLED: types<{ value: boolean }>(),
      SET_READONLY: types<{ value: boolean }>(),
      FORM_RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiSwitchWidget" as const,
  initial: "ready",
  context: {
    checked: false,
    initial: false,
    disabled: false,
    readonly: false,
    submits: 0,
  },
  states: {
    ready: {
      on: {
        CLICK: ({ context }) => ({
          context:
            context.disabled || context.readonly ? context : { ...context, checked: !context.checked },
        }),
        CLICK_LABEL: ({ context }) => ({
          context:
            context.disabled || context.readonly ? context : { ...context, checked: !context.checked },
        }),
        PRESS_SPACE: ({ context }) => ({
          context:
            context.disabled || context.readonly ? context : { ...context, checked: !context.checked },
        }),
        PRESS_ENTER: ({ context }) => ({
          context: context.disabled ? context : { ...context, submits: context.submits + 1 },
        }),
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, checked: event.value },
        }),
        SET_DISABLED: ({ context, event }) => ({
          context: { ...context, disabled: event.value },
        }),
        SET_READONLY: ({ context, event }) => ({
          context: { ...context, readonly: event.value },
        }),
        FORM_RESET: ({ context }) => ({
          context: { ...context, checked: context.initial },
        }),
      },
    },
  },
});

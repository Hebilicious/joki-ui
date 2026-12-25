import { setup, types } from "xstate";

export const ENABLED_RADIOS = ["free", "pro", "enterprise"] as const;
export type EnabledRadio = (typeof ENABLED_RADIOS)[number];

function stepRadio(current: EnabledRadio, step: 1 | -1): EnabledRadio {
  const index = ENABLED_RADIOS.indexOf(current);
  return ENABLED_RADIOS[(index + step + ENABLED_RADIOS.length) % ENABLED_RADIOS.length]!;
}

export interface RadioModelInput {
  readonly readonly: boolean;
}

export interface RadioModelContext {
  readonly readonly: boolean;
  readonly chosen: EnabledRadio | null;
  readonly focused: EnabledRadio | undefined;
}

function stepFocus(context: RadioModelContext, step: 1 | -1) {
  const next = stepRadio(context.focused!, step);
  return {
    context: {
      ...context,
      focused: next,
      chosen: context.readonly ? context.chosen : next,
    },
  };
}

export const radioModel = setup({
  schemas: {
    input: types<RadioModelInput>(),
    context: types<RadioModelContext>(),
    events: {
      FOCUS_RADIO: types<{ value: EnabledRadio }>(),
      CLICK_RADIO: types<{ value: EnabledRadio }>(),
      ARROW_DOWN: types<{}>(),
      ARROW_RIGHT: types<{}>(),
      ARROW_UP: types<{}>(),
      ARROW_LEFT: types<{}>(),
      SPACE: types<{}>(),
      ENTER: types<{}>(),
      LEAVE: types<{}>(),
      MODEL_SET: types<{ value: EnabledRadio }>(),
      MODEL_CLEAR: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiRadioGroupWidget" as const,
  initial: "outside",
  context: ({ input }) => ({ readonly: input.readonly, chosen: null, focused: undefined }),
  on: {
    FOCUS_RADIO: ({ context, event }) => ({
      target: ".focused",
      context: { ...context, focused: event.value },
    }),
    CLICK_RADIO: ({ context, event }) => ({
      target: ".focused",
      context: {
        ...context,
        chosen: context.readonly ? context.chosen : event.value,
        focused: event.value,
      },
    }),
    MODEL_SET: ({ context, event }) => ({
      context: { ...context, chosen: event.value },
    }),
    MODEL_CLEAR: ({ context }) => ({
      context: { ...context, chosen: null },
    }),
  },
  states: {
    outside: {},
    focused: {
      on: {
        ARROW_DOWN: ({ context }) => stepFocus(context, 1),
        ARROW_RIGHT: ({ context }) => stepFocus(context, 1),
        ARROW_UP: ({ context }) => stepFocus(context, -1),
        ARROW_LEFT: ({ context }) => stepFocus(context, -1),
        SPACE: ({ context }) => ({
          context: {
            ...context,
            chosen: context.readonly ? context.chosen : context.focused!,
          },
        }),
        ENTER: ({ context }) => ({
          context,
        }),
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...context, focused: undefined },
        }),
      },
    },
  },
});

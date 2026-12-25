import { setup, types } from "xstate";

import { moveIndex, type RovingStep } from "../../src/shared/roving-focus.js";

export const ENABLED_RADIOS = ["free", "pro", "enterprise"] as const;
export type EnabledRadio = (typeof ENABLED_RADIOS)[number];

function stepRadio(current: EnabledRadio, step: RovingStep): EnabledRadio {
  const index = ENABLED_RADIOS.indexOf(current);
  return ENABLED_RADIOS[moveIndex(index, step, ENABLED_RADIOS.length, true)]!;
}

export interface RadioModelInput {
  readonly readonly: boolean;
}

export interface RadioModelContext {
  readonly readonly: boolean;
  readonly chosen: EnabledRadio | null;
  readonly focused: EnabledRadio | undefined;
}

/**
 * Behavioral specification for a rendered `<JokiRadioGroup>` with controlled `v-model` and a
 * disabled radio (`team`).
 *
 * Models the post-mount contract:
 * - While focus is inside the group (`focused`), the single tab stop (`tabindex="0"`) tracks the
 *   focused radio (important when unchecked or `readonly`).
 * - When focus leaves the group (`LEAVE`), the tab stop snaps back to the checked radio, or the
 *   first enabled radio (`free`) when nothing is checked.
 * - Both vertical (`ArrowDown`/`ArrowUp`) and horizontal (`ArrowRight`/`ArrowLeft`) arrows skip
 *   the disabled `team` radio, wrap around (`loop: true`), and select unless `readonly`.
 * - `Space` checks the focused radio unless `readonly`; `Enter` never checks a radio.
 * - External `v-model` updates (`MODEL_SET`, `MODEL_CLEAR`) update the checked state without
 *   stealing focus.
 */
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
        ARROW_DOWN: ({ context }) => {
          const next = stepRadio(context.focused!, 1);
          return {
            context: {
              ...context,
              focused: next,
              chosen: context.readonly ? context.chosen : next,
            },
          };
        },
        ARROW_RIGHT: ({ context }) => {
          const next = stepRadio(context.focused!, 1);
          return {
            context: {
              ...context,
              focused: next,
              chosen: context.readonly ? context.chosen : next,
            },
          };
        },
        ARROW_UP: ({ context }) => {
          const next = stepRadio(context.focused!, -1);
          return {
            context: {
              ...context,
              focused: next,
              chosen: context.readonly ? context.chosen : next,
            },
          };
        },
        ARROW_LEFT: ({ context }) => {
          const next = stepRadio(context.focused!, -1);
          return {
            context: {
              ...context,
              focused: next,
              chosen: context.readonly ? context.chosen : next,
            },
          };
        },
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

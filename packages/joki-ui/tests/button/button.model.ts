import { setup, types } from "xstate";

export interface ButtonModelContext {
  readonly disabled: boolean;
  readonly focusableWhenDisabled: boolean;
  readonly hasError: boolean;
  readonly actionCount: number;
  readonly announcedText: string;
}

export const buttonModel = setup({
  schemas: {
    context: types<ButtonModelContext>(),
    events: {
      PRESS: types<{}>(),
      TICK_ANNOUNCE: types<{}>(),
      RESOLVE: types<{}>(),
      REJECT: types<{}>(),
      SET_DISABLED: types<{ readonly value: boolean }>(),
      SET_FOCUSABLE: types<{ readonly value: boolean }>(),
    },
  },
}).createMachine({
  id: "jokiButtonWidget" as const,
  initial: "idle",
  context: {
    disabled: false,
    focusableWhenDisabled: false,
    hasError: false,
    actionCount: 0,
    announcedText: "",
  },
  states: {
    idle: {
      on: {
        PRESS: ({ context }) =>
          context.disabled
            ? { context }
            : {
                target: "pending",
                context: {
                  ...context,
                  hasError: false,
                  actionCount: context.actionCount + 1,
                  announcedText: "",
                },
              },
        TICK_ANNOUNCE: ({ context }) => ({ context }),
        SET_DISABLED: ({ context, event }) => ({
          context: { ...context, disabled: event.value },
        }),
        SET_FOCUSABLE: ({ context, event }) => ({
          context: { ...context, focusableWhenDisabled: event.value },
        }),
      },
    },
    pending: {
      initial: "silent",
      on: {
        PRESS: ({ context }) => ({ context }),
        RESOLVE: ({ context }) => ({
          target: "idle",
          context: { ...context, hasError: false },
        }),
        REJECT: ({ context }) => ({
          target: "idle",
          context: { ...context, hasError: true },
        }),
        SET_DISABLED: ({ context, event }) => ({
          context: { ...context, disabled: event.value },
        }),
        SET_FOCUSABLE: ({ context, event }) => ({
          context: { ...context, focusableWhenDisabled: event.value },
        }),
      },
      states: {
        silent: {
          on: {
            TICK_ANNOUNCE: ({ context }) => ({
              target: "announced",
              context: { ...context, announcedText: "Loading" },
            }),
          },
        },
        announced: {
          on: {
            TICK_ANNOUNCE: ({ context }) => ({ context }),
          },
        },
      },
    },
  },
});

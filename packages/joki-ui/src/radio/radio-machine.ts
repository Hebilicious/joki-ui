import { setup, types } from "xstate";

interface Context {
  focused: string | undefined;
}

export const radioMachine = setup({
  schemas: {
    context: types<Context>(),
    events: {
      MOUNT: types<{}>(),
      FOCUS: types<{ value: string }>(),
      LEAVE: types<{}>(),
    },
  },
}).createMachine({
  id: "radio" as const,
  initial: "beforeMount",
  context: () => ({ focused: undefined }),
  on: {
    FOCUS: ({ event }) => ({
      target: ".focused",
      context: { focused: event.value },
    }),
  },
  states: {
    beforeMount: {
      on: {
        MOUNT: { target: "outside" },
      },
    },
    outside: {},
    focused: {
      on: {
        LEAVE: {
          target: "outside",
          context: { focused: undefined },
        },
      },
    },
  },
});

import { setup, types } from "xstate";

interface Input {
  initial: string | undefined;
  change(value: string): void;
}

interface Context {
  input: Input;
  chosen: string | undefined;
  focused: string | undefined;
}

// During registration the server's choice reserves the tab stop. After mount, focus takes precedence
// inside the list, even when manual activation leaves another tab selected.
export const tabsMachine = setup({
  schemas: {
    input: types<Input>(),
    context: types<Context>(),
    events: {
      MOUNT: types<{ known: boolean }>(),
      MODEL: types<{ value: string }>(),
      RESET: types<{ value: string | undefined }>(),
      FOCUS: types<{ value: string }>(),
      LEAVE: types<{}>(),
      SELECT: types<{ value: string }>(),
    },
  },
  actions: {
    change: ({ context, event }: { context: Context; event: { value: string } }) =>
      context.input.change(event.value),
  },
}).createMachine({
  id: "tabs" as const,
  initial: "registering",
  context: ({ input }) => ({ input, chosen: input.initial, focused: undefined }),
  on: {
    MODEL: ({ context, event }) => ({ context: { ...context, chosen: event.value } }),
    RESET: ({ context, event }) => ({ context: { ...context, chosen: event.value } }),
    SELECT: (args, enq) => {
      enq(args.actions.change, args);
      return { context: { ...args.context, chosen: args.event.value } };
    },
    FOCUS: ({ context, event }) => ({
      target: ".focused",
      context: { ...context, focused: event.value },
    }),
  },
  states: {
    registering: {
      on: {
        MOUNT: ({ context, event }) => ({
          target: "outside",
          context: { ...context, chosen: event.known ? context.chosen : undefined },
        }),
      },
    },
    outside: {},
    focused: {
      on: {
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...context, focused: undefined },
        }),
      },
    },
  },
});

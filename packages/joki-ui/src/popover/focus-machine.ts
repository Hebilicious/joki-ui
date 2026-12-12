import { setup, types } from "xstate";

type Focus = () => void;
interface Context {
  pending: Focus | undefined;
}

// Opening with an arrow reserves the first or last menu item before the model changes.
// An ordinary opening supplies its default focus only if no arrow has already claimed it.
export const focusMachine = setup({
  schemas: {
    context: types<Context>(),
    events: {
      ARROW: types<{ focus: Focus }>(),
      OPEN: types<{ focus: Focus | undefined }>(),
      RENDERED: types<{ open: boolean }>(),
      CLOSE: types<{}>(),
    },
  },
  actions: {
    focus: ({ context }: { context: Context }) => context.pending?.(),
  },
}).createMachine({
  id: "popoverFocus" as const,
  initial: "idle",
  context: { pending: undefined },
  on: {
    ARROW: ({ event }) => ({ target: ".waiting", context: { pending: event.focus } }),
  },
  states: {
    idle: {
      on: {
        OPEN: ({ event }) => ({ target: "waiting", context: { pending: event.focus } }),
      },
    },
    waiting: {
      on: {
        CLOSE: () => ({ target: "idle", context: { pending: undefined } }),
        RENDERED: (args, enq) => {
          if (args.event.open) enq(args.actions.focus, args);
          return { target: "idle", context: { pending: undefined } };
        },
      },
    },
  },
});

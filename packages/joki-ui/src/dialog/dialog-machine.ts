import { setup, types } from "xstate";

interface Input {
  show(): void;
  hide(): void;
  dismiss(): void;
}

// The model owns visibility. A backdrop click can request dismissal only within the press that began it.
export const dialogMachine = setup({
  schemas: {
    input: types<Input>(),
    context: types<Input>(),
    events: {
      OPEN: types<{}>(),
      CLOSE: types<{}>(),
      CANCEL: types<{}>(),
      PRESS: types<{ backdrop: boolean }>(),
      CLICK: types<{ backdrop: boolean }>(),
    },
  },
  actions: {
    show: ({ context }: { context: Input }) => context.show(),
    hide: ({ context }: { context: Input }) => context.hide(),
    dismiss: ({ context }: { context: Input }) => context.dismiss(),
  },
}).createMachine({
  id: "dialog" as const,
  context: ({ input }) => input,
  initial: "closed",
  states: {
    closed: {
      on: {
        OPEN: () => ({ target: "open" }),
        // A script may call showModal() and Escape may arrive before the browser reports the opening.
        CANCEL: (args, enq) => {
          enq(args.actions.hide, args);
          return {};
        },
      },
    },
    open: {
      entry: (args, enq) => {
        enq(args.actions.show, args);
      },
      exit: (args, enq) => {
        enq(args.actions.hide, args);
      },
      initial: "idle",
      on: {
        CLOSE: () => ({ target: "closed" }),
        CANCEL: (args, enq) => {
          enq(args.actions.dismiss, args);
          return {};
        },
        PRESS: ({ event }) => ({ target: event.backdrop ? ".pressed" : ".idle" }),
      },
      states: {
        idle: {},
        pressed: {
          on: {
            CLICK: (args, enq) => {
              if (args.event.backdrop) enq(args.actions.dismiss, args);
              return { target: "idle" };
            },
          },
        },
      },
    },
  },
});

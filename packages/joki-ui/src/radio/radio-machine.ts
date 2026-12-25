import { setup, types } from "xstate";

interface Context {
  focused: string | undefined;
}

// During registration the initial value reserves the tab stop so SSR renders one `tabindex="0"`.
// After mount, focus inside the group holds the tab stop (for example while arrowing in a readonly
// group), and leaving snaps the tab stop back to the checked radio or the first enabled one.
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
  initial: "registering",
  context: () => ({ focused: undefined }),
  on: {
    FOCUS: ({ event }) => ({
      target: ".focused",
      context: { focused: event.value },
    }),
  },
  states: {
    registering: {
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

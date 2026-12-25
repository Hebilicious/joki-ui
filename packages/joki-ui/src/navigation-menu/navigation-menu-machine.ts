import { setup, types } from "xstate";

export type NavigationMenuValueChangeReason =
  | "trigger-hover"
  | "trigger-press"
  | "escape-key"
  | "outside-press"
  | "focus-out"
  | "link-press"
  | "find-in-page"
  | "parent-close"
  | "imperative";

export type NavigationMenuOpener = "hover" | "pointer" | "keyboard" | "touch" | "imperative";

export interface NavigationMenuChangeDetails {
  readonly reason: NavigationMenuValueChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface NavigationMenuMachineInput {
  readonly initialValue: string | null;
}

export interface NavigationMenuMachineContext {
  readonly value: string | null;
  readonly active: string | null;
  readonly previous: string | null;
  readonly forward: boolean | null;
  readonly opener: NavigationMenuOpener | null;
  readonly exiting: readonly string[];
}

interface OpenPayload {
  readonly value: string;
  readonly opener: NavigationMenuOpener;
  readonly order: readonly string[];
  readonly hasViewport: boolean;
}

interface SyncPayload {
  readonly value: string | null;
  readonly opener: NavigationMenuOpener;
  readonly order: readonly string[];
  readonly hasViewport: boolean;
}

function transitionToOpen(
  context: NavigationMenuMachineContext,
  payload: OpenPayload,
): NavigationMenuMachineContext {
  const from = context.value;
  if (from === payload.value) {
    return {
      ...context,
      opener: payload.opener,
    };
  }
  const switching = from !== null;
  const forward = switching ? payload.order.indexOf(payload.value) > payload.order.indexOf(from) : null;
  const exiting = [
    ...context.exiting.filter((key) => key !== payload.value && key !== from),
    ...(switching && payload.hasViewport ? [from] : []),
  ];
  return {
    value: payload.value,
    active: payload.value,
    previous: switching ? from : null,
    forward,
    opener: payload.opener,
    exiting,
  };
}

function transitionToClosed(context: NavigationMenuMachineContext): NavigationMenuMachineContext {
  return {
    ...context,
    value: null,
    previous: null,
    forward: null,
    opener: null,
  };
}

export const navigationMenuMachine = setup({
  schemas: {
    input: types<NavigationMenuMachineInput>(),
    context: types<NavigationMenuMachineContext>(),
    events: {
      OPEN: types<OpenPayload>(),
      CLOSE: types<{}>(),
      UPGRADE_OPENER: types<{ readonly opener: NavigationMenuOpener }>(),
      SYNC_VALUE: types<SyncPayload>(),
      CONTENT_EXIT_COMPLETE: types<{ readonly value: string }>(),
      VIEWPORT_EXIT_COMPLETE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiNavigationMenu" as const,
  initial: "closed",
  context: ({ input }) => ({
    value: input.initialValue,
    active: input.initialValue,
    previous: null,
    forward: null,
    opener: input.initialValue !== null ? "imperative" : null,
    exiting: [],
  }),
  on: {
    CONTENT_EXIT_COMPLETE: ({ context, event }) => ({
      context: {
        ...context,
        exiting: context.exiting.filter((key) => key !== event.value),
      },
    }),
    SYNC_VALUE: ({ context, event }) => {
      if (event.value === null) {
        return context.value === null
          ? {}
          : {
              target: ".closed",
              context: transitionToClosed(context),
            };
      }
      return {
        target: ".open",
        context: transitionToOpen(context, {
          value: event.value,
          opener: event.opener,
          order: event.order,
          hasViewport: event.hasViewport,
        }),
      };
    },
  },
  states: {
    closed: {
      always: ({ context }) => (context.value !== null ? { target: "open" } : undefined),
      on: {
        OPEN: ({ context, event }) => ({
          target: "open",
          context: transitionToOpen(context, event),
        }),
        VIEWPORT_EXIT_COMPLETE: ({ context }) => ({
          context: {
            ...context,
            active: null,
            exiting: [],
          },
        }),
      },
    },
    open: {
      on: {
        OPEN: ({ context, event }) => ({
          context: transitionToOpen(context, event),
        }),
        UPGRADE_OPENER: ({ context, event }) => ({
          context: {
            ...context,
            opener: event.opener,
          },
        }),
        CLOSE: ({ context }) => ({
          target: "closed",
          context: transitionToClosed(context),
        }),
      },
    },
  },
});

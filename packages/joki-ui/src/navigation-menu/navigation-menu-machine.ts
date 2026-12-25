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

export interface PendingControlledChange {
  readonly value: string | null;
  readonly opener: NavigationMenuOpener;
  readonly focusPanel: boolean;
}

export interface NavigationMenuMachineContext {
  readonly value: string | null;
  readonly active: string | null;
  readonly previous: string | null;
  readonly forward: boolean | null;
  readonly opener: NavigationMenuOpener | null;
  readonly exiting: readonly string[];
  readonly pendingFocus: string | null;
  readonly pendingControlled: PendingControlledChange | null;
  readonly reportedOpen: boolean;
  readonly openedSinceClose: boolean;
}

interface OpenPayload {
  readonly value: string;
  readonly opener: NavigationMenuOpener;
  readonly order: readonly string[];
  readonly hasViewport: boolean;
  readonly focusPanel?: boolean;
}

interface SyncPayload {
  readonly value: string | null;
  readonly order: readonly string[];
  readonly hasViewport: boolean;
}

function transitionToOpen(
  context: NavigationMenuMachineContext,
  payload: OpenPayload,
): NavigationMenuMachineContext {
  const from = context.value;
  const pendingFocus = payload.focusPanel === true ? payload.value : null;
  if (from === payload.value) {
    return {
      ...context,
      opener: payload.opener,
      pendingFocus,
      pendingControlled: null,
    };
  }
  const switching = from !== null;
  const forward = switching ? payload.order.indexOf(payload.value) > payload.order.indexOf(from) : null;
  const exiting = [
    ...context.exiting.filter((key) => key !== payload.value && key !== from),
    ...(switching && payload.hasViewport ? [from] : []),
  ];
  return {
    ...context,
    value: payload.value,
    active: payload.value,
    previous: switching ? from : null,
    forward,
    opener: payload.opener,
    exiting,
    pendingFocus,
    pendingControlled: null,
    openedSinceClose: switching ? context.openedSinceClose : true,
  };
}

function transitionToClosed(context: NavigationMenuMachineContext): NavigationMenuMachineContext {
  return {
    ...context,
    value: null,
    previous: null,
    forward: null,
    opener: null,
    pendingFocus: null,
    pendingControlled: null,
  };
}

export const navigationMenuMachine = setup({
  schemas: {
    input: types<NavigationMenuMachineInput>(),
    context: types<NavigationMenuMachineContext>(),
    events: {
      OPEN: types<OpenPayload>(),
      CLOSE: types<{}>(),
      UPGRADE_OPENER: types<{ readonly opener: NavigationMenuOpener; readonly focusPanel?: boolean }>(),
      STAGE_CONTROLLED: types<PendingControlledChange>(),
      CLEAR_CONTROLLED: types<{ readonly expected: PendingControlledChange }>(),
      SYNC_VALUE: types<SyncPayload>(),
      FULFILL_PENDING_FOCUS: types<{}>(),
      CONTENT_EXIT_COMPLETE: types<{ readonly value: string }>(),
      VIEWPORT_EXIT_COMPLETE: types<{}>(),
      MARK_REPORTED: types<{ readonly open: boolean }>(),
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
    pendingFocus: null,
    pendingControlled: null,
    reportedOpen: input.initialValue !== null,
    openedSinceClose: input.initialValue !== null,
  }),
  on: {
    STAGE_CONTROLLED: ({ context, event }) => ({
      context: {
        ...context,
        pendingControlled: {
          value: event.value,
          opener: event.opener,
          focusPanel: event.focusPanel,
        },
      },
    }),
    CLEAR_CONTROLLED: ({ context, event }) =>
      context.pendingControlled === event.expected
        ? { context: { ...context, pendingControlled: null } }
        : {},
    FULFILL_PENDING_FOCUS: ({ context }) =>
      context.pendingFocus !== null ? { context: { ...context, pendingFocus: null } } : {},
    CONTENT_EXIT_COMPLETE: ({ context, event }) => ({
      context: {
        ...context,
        exiting: context.exiting.filter((key) => key !== event.value),
      },
    }),
    MARK_REPORTED: ({ context, event }) => ({
      context: {
        ...context,
        reportedOpen: event.open,
        openedSinceClose: event.open ? context.openedSinceClose : false,
      },
    }),
    SYNC_VALUE: ({ context, event }) => {
      const staged =
        context.pendingControlled !== null && context.pendingControlled.value === event.value
          ? context.pendingControlled
          : null;
      if (event.value === null) {
        return context.value === null
          ? { context: { ...context, pendingControlled: null, pendingFocus: null } }
          : {
              target: ".closed",
              context: transitionToClosed(context),
            };
      }
      return {
        target: ".open",
        context: transitionToOpen(context, {
          value: event.value,
          opener: staged?.opener ?? "imperative",
          order: event.order,
          hasViewport: event.hasViewport,
          focusPanel: staged?.focusPanel ?? false,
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
            pendingFocus: event.focusPanel === true ? context.value : context.pendingFocus,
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

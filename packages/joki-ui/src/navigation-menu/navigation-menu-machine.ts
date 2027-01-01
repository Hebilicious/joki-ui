import { nextTick } from "vue";
import { createCallbackLogic, setup, types } from "xstate";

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
  readonly onAmbientFocusOut?: ((event: FocusEvent) => void) | undefined;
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
  readonly outgoing: string | null;
  readonly forward: boolean | null;
  readonly opener: NavigationMenuOpener | null;
  readonly pendingFocus: string | null;
  readonly pendingControlled: PendingControlledChange | null;
  readonly reportedOpen: boolean;
  readonly openedSinceClose: boolean;
  readonly onAmbientFocusOut: ((event: FocusEvent) => void) | undefined;
}

interface OpenPayload {
  readonly value: string;
  readonly opener: NavigationMenuOpener;
  readonly order: readonly string[];
  readonly focusPanel?: boolean;
}

interface SyncPayload {
  readonly value: string | null;
  readonly order: readonly string[];
}

const settleSwitchActor = createCallbackLogic<{ type: never }>(({ sendBack }) => {
  let active = true;
  void nextTick().then(() => {
    queueMicrotask(() => {
      if (active) sendBack({ type: "SWITCH_SETTLED" });
    });
  });
  return () => {
    active = false;
  };
});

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
  const outgoing = switching
    ? context.outgoing !== null && context.outgoing !== payload.value
      ? context.outgoing
      : from
    : null;
  return {
    ...context,
    value: payload.value,
    active: payload.value,
    previous: switching ? from : null,
    outgoing,
    forward,
    opener: payload.opener,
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
    outgoing: null,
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
      STAGE_CONTROLLED: types<{ readonly staged: PendingControlledChange }>(),
      CLEAR_CONTROLLED: types<{ readonly expected: PendingControlledChange }>(),
      SYNC_VALUE: types<SyncPayload>(),
      FULFILL_PENDING_FOCUS: types<{}>(),
      VIEWPORT_EXIT_COMPLETE: types<{}>(),
      MARK_REPORTED: types<{ readonly open: boolean }>(),
      AMBIENT_FOCUS_OUT: types<{ readonly event: FocusEvent }>(),
      SWITCH_SETTLED: types<{}>(),
    },
  },
  actors: {
    settleSwitch: settleSwitchActor,
  },
  actions: {
    closeOnAmbientFocusOut: (
      { context }: { context: NavigationMenuMachineContext },
      params: { readonly event: FocusEvent },
    ) => {
      context.onAmbientFocusOut?.(params.event);
    },
  },
}).createMachine({
  id: "jokiNavigationMenu" as const,
  initial: "closed",
  context: ({ input }) => ({
    value: input.initialValue,
    active: input.initialValue,
    previous: null,
    outgoing: null,
    forward: null,
    opener: input.initialValue !== null ? "imperative" : null,
    pendingFocus: null,
    pendingControlled: null,
    reportedOpen: input.initialValue !== null,
    openedSinceClose: input.initialValue !== null,
    onAmbientFocusOut: input.onAmbientFocusOut,
  }),
  on: {
    STAGE_CONTROLLED: ({ context, event }) => ({
      context: {
        ...context,
        pendingControlled: event.staged,
      },
    }),
    CLEAR_CONTROLLED: ({ context, event }) =>
      context.pendingControlled === event.expected
        ? { context: { ...context, pendingControlled: null } }
        : {},
    FULFILL_PENDING_FOCUS: ({ context }) =>
      context.pendingFocus !== null ? { context: { ...context, pendingFocus: null } } : {},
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
      const nextContext = transitionToOpen(context, {
        value: event.value,
        opener: staged?.opener ?? "imperative",
        order: event.order,
        focusPanel: staged?.focusPanel ?? false,
      });
      if (context.value === null) {
        return { target: ".open.stable", context: nextContext };
      }
      if (context.value !== event.value) {
        return { target: ".open.switching", reenter: true, context: nextContext };
      }
      return { context: nextContext };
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
          },
        }),
        AMBIENT_FOCUS_OUT: () => ({}),
      },
    },
    open: {
      initial: "stable",
      on: {
        OPEN: ({ context, event }) => {
          const nextContext = transitionToOpen(context, event);
          return context.value !== null && context.value !== event.value
            ? { target: ".switching", reenter: true, context: nextContext }
            : { context: nextContext };
        },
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
      states: {
        stable: {
          on: {
            AMBIENT_FOCUS_OUT: (args, enq) => {
              enq(args.actions.closeOnAmbientFocusOut, args, { event: args.event.event });
              return {};
            },
          },
        },
        switching: {
          invoke: {
            src: "settleSwitch",
          },
          on: {
            AMBIENT_FOCUS_OUT: () => ({}),
            SWITCH_SETTLED: ({ context }) => ({
              target: "stable",
              context: {
                ...context,
                outgoing: null,
              },
            }),
          },
        },
      },
    },
  },
});

export interface TriggerPressMachineInput {
  readonly getTrigger: () => HTMLElement | null;
}

interface TriggerPressMachineContext {
  readonly getTrigger: () => HTMLElement | null;
  readonly pointerId: number | null;
  readonly pointerType: string | null;
}

const trackTriggerPointerActor = createCallbackLogic<
  { type: never },
  { readonly getTrigger: () => HTMLElement | null }
>(({ input, sendBack }) => {
  const doc = input.getTrigger()?.ownerDocument ?? null;
  const view = doc?.defaultView ?? null;
  if (doc === null) return () => {};
  const onPointerUp = (event: PointerEvent) => {
    const trigger = input.getTrigger();
    const inside = trigger !== null && event.target instanceof Node && trigger.contains(event.target);
    sendBack({ type: "POINTER_UP", pointerId: event.pointerId, inside });
  };
  const onPointerCancel = (event: PointerEvent) => {
    sendBack({ type: "POINTER_CANCEL", pointerId: event.pointerId });
  };
  const onWindowBlur = () => {
    sendBack({ type: "RESET" });
  };
  doc.addEventListener("pointerup", onPointerUp, true);
  doc.addEventListener("pointercancel", onPointerCancel, true);
  view?.addEventListener("blur", onWindowBlur);
  return () => {
    doc.removeEventListener("pointerup", onPointerUp, true);
    doc.removeEventListener("pointercancel", onPointerCancel, true);
    view?.removeEventListener("blur", onWindowBlur);
  };
});

function clearTriggerPress(context: TriggerPressMachineContext): TriggerPressMachineContext {
  return {
    ...context,
    pointerId: null,
    pointerType: null,
  };
}

export const triggerPressMachine = setup({
  schemas: {
    input: types<TriggerPressMachineInput>(),
    context: types<TriggerPressMachineContext>(),
    events: {
      POINTER_DOWN: types<{ readonly pointerId: number; readonly pointerType: string }>(),
      POINTER_UP: types<{ readonly pointerId: number; readonly inside: boolean }>(),
      POINTER_CANCEL: types<{ readonly pointerId: number }>(),
      RESET: types<{}>(),
    },
  },
  actors: {
    trackPointer: trackTriggerPointerActor,
  },
}).createMachine({
  id: "jokiNavigationMenuTriggerPress" as const,
  initial: "idle",
  context: ({ input }) => ({
    getTrigger: input.getTrigger,
    pointerId: null,
    pointerType: null,
  }),
  on: {
    POINTER_DOWN: ({ context, event }) => ({
      target: ".pressing",
      context: {
        ...context,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
      },
    }),
    RESET: ({ context }) =>
      context.pointerId === null && context.pointerType === null
        ? {}
        : {
            target: ".idle",
            context: clearTriggerPress(context),
          },
  },
  states: {
    idle: {},
    pressing: {
      invoke: {
        src: "trackPointer",
        input: ({ context }) => ({ getTrigger: context.getTrigger }),
      },
      on: {
        POINTER_UP: ({ context, event }) => {
          if (event.pointerId !== context.pointerId) return {};
          return event.inside
            ? { target: "released", context: { ...context, pointerId: null } }
            : { target: "idle", context: clearTriggerPress(context) };
        },
        POINTER_CANCEL: ({ context, event }) =>
          event.pointerId === context.pointerId
            ? { target: "idle", context: clearTriggerPress(context) }
            : {},
      },
    },
    released: {
      after: {
        0: ({ context }) => ({ target: "idle", context: clearTriggerPress(context) }),
      },
    },
  },
});

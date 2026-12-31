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
  readonly pendingFocus: string | null;
  readonly pendingControlled: PendingControlledChange | null;
  readonly reportedOpen: boolean;
  readonly openedSinceClose: boolean;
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
  return {
    ...context,
    value: payload.value,
    active: payload.value,
    previous: switching ? from : null,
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
    pendingFocus: null,
    pendingControlled: null,
    reportedOpen: input.initialValue !== null,
    openedSinceClose: input.initialValue !== null,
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
      return {
        target: ".open",
        context: transitionToOpen(context, {
          value: event.value,
          opener: staged?.opener ?? "imperative",
          order: event.order,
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
  { readonly getTrigger: () => HTMLElement | null; readonly pointerId: number | null }
>(({ input, sendBack }) => {
  const doc = input.getTrigger()?.ownerDocument ?? null;
  const view = doc?.defaultView ?? null;
  const trackedId = input.pointerId;
  if (doc === null || trackedId === null) return () => {};
  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId !== trackedId) return;
    const trigger = input.getTrigger();
    const inside = trigger !== null && event.target instanceof Node && trigger.contains(event.target);
    sendBack({ type: "POINTER_UP", pointerId: event.pointerId, inside });
  };
  const onPointerCancel = (event: PointerEvent) => {
    if (event.pointerId !== trackedId) return;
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

const clearReleasedPointerActor = createCallbackLogic<
  { type: never },
  { readonly getTrigger: () => HTMLElement | null }
>(({ input, sendBack }) => {
  const view = input.getTrigger()?.ownerDocument.defaultView ?? null;
  if (view === null) {
    queueMicrotask(() => sendBack({ type: "RESET" }));
    return () => {};
  }
  const timer = view.setTimeout(() => {
    sendBack({ type: "RESET" });
  }, 0);
  return () => {
    view.clearTimeout(timer);
  };
});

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
    clearReleased: clearReleasedPointerActor,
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
      reenter: true,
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
            context: {
              ...context,
              pointerId: null,
              pointerType: null,
            },
          },
  },
  states: {
    idle: {
      on: {
        POINTER_CANCEL: () => ({}),
      },
    },
    pressing: {
      invoke: {
        src: "trackPointer",
        input: ({ context }) => ({
          getTrigger: context.getTrigger,
          pointerId: context.pointerId,
        }),
      },
      on: {
        POINTER_UP: ({ context, event }) => {
          if (event.pointerId !== context.pointerId) return {};
          if (!event.inside) {
            return {
              target: "idle",
              context: {
                ...context,
                pointerId: null,
                pointerType: null,
              },
            };
          }
          return {
            target: "released",
            context: {
              ...context,
              pointerId: null,
            },
          };
        },
        POINTER_CANCEL: ({ context, event }) => {
          if (event.pointerId !== context.pointerId) return {};
          return {
            target: "idle",
            context: {
              ...context,
              pointerId: null,
              pointerType: null,
            },
          };
        },
      },
    },
    released: {
      invoke: {
        src: "clearReleased",
        input: ({ context }) => ({ getTrigger: context.getTrigger }),
      },
      on: {
        POINTER_CANCEL: () => ({}),
      },
    },
  },
});

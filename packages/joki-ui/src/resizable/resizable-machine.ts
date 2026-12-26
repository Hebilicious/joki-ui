// XState v6 interaction machine for JokiResizable: active handle drag, keyboard stepping,
// pointer hover tracking, and mid-interaction disable/unmount cleanup.
//
// Behavioral design follows ui-sdk's resizable primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/resizable/resizable-api.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

import { setup, types } from "xstate";

export interface ResizableMachineContext {
  readonly activeHandleKey: string | null;
  readonly activeHandleIndex: number | null;
  readonly hoveringHandleKey: string | null;
  readonly startLayout: readonly number[] | null;
  readonly lastEvent: Event | undefined;
}

export type ResizableMachineEvent =
  | { readonly type: "HOVER_ENTER"; readonly handleKey: string }
  | { readonly type: "HOVER_LEAVE"; readonly handleKey?: string | undefined }
  | {
      readonly type: "START_DRAG";
      readonly handleKey: string;
      readonly handleIndex: number;
      readonly startLayout: readonly number[];
      readonly event?: Event | undefined;
    }
  | { readonly type: "DRAG_MOVE"; readonly event?: Event | undefined }
  | { readonly type: "DRAG_END"; readonly event?: Event | undefined }
  | { readonly type: "DRAG_CANCEL"; readonly event?: Event | undefined }
  | {
      readonly type: "KEY_STEP";
      readonly handleKey: string;
      readonly handleIndex: number;
      readonly startLayout: readonly number[];
      readonly event?: Event | undefined;
    }
  | { readonly type: "END_KEYS"; readonly event?: Event | undefined }
  | { readonly type: "DISABLE" }
  | { readonly type: "HANDLE_UNMOUNT"; readonly handleKey: string };

type Payload<Type extends ResizableMachineEvent["type"]> = Omit<
  Extract<ResizableMachineEvent, { type: Type }>,
  "type"
>;

const CLEARED_INTERACTION = {
  activeHandleKey: null,
  activeHandleIndex: null,
  startLayout: null,
  lastEvent: undefined,
} as const;

function nextHoverAfterLeave(current: string | null, handleKey: string | undefined): string | null {
  return handleKey === undefined || current === handleKey ? null : current;
}

function enterDrag(
  context: ResizableMachineContext,
  event: Extract<ResizableMachineEvent, { type: "START_DRAG" }>,
) {
  return {
    target: "dragging" as const,
    context: {
      ...context,
      activeHandleKey: event.handleKey,
      activeHandleIndex: event.handleIndex,
      startLayout: event.startLayout.slice(),
      lastEvent: event.event,
    },
  };
}

function handleUnmount(
  context: ResizableMachineContext,
  handleKey: string,
  active: boolean,
) {
  const hoveringHandleKey = nextHoverAfterLeave(context.hoveringHandleKey, handleKey);
  if (active && context.activeHandleKey === handleKey) {
    return {
      target: "idle" as const,
      context: {
        ...CLEARED_INTERACTION,
        hoveringHandleKey,
      },
    };
  }
  return {
    context: {
      ...context,
      hoveringHandleKey,
    },
  };
}

export const resizableMachine = setup({
  schemas: {
    context: types<ResizableMachineContext>(),
    events: {
      HOVER_ENTER: types<Payload<"HOVER_ENTER">>(),
      HOVER_LEAVE: types<Payload<"HOVER_LEAVE">>(),
      START_DRAG: types<Payload<"START_DRAG">>(),
      DRAG_MOVE: types<Payload<"DRAG_MOVE">>(),
      DRAG_END: types<Payload<"DRAG_END">>(),
      DRAG_CANCEL: types<Payload<"DRAG_CANCEL">>(),
      KEY_STEP: types<Payload<"KEY_STEP">>(),
      END_KEYS: types<Payload<"END_KEYS">>(),
      DISABLE: types<Payload<"DISABLE">>(),
      HANDLE_UNMOUNT: types<Payload<"HANDLE_UNMOUNT">>(),
    },
  },
}).createMachine({
  id: "resizable" as const,
  initial: "idle",
  context: {
    ...CLEARED_INTERACTION,
    hoveringHandleKey: null,
  },
  on: {
    HOVER_ENTER: ({ context, event }) => ({
      context: {
        ...context,
        hoveringHandleKey: event.handleKey,
      },
    }),
    HOVER_LEAVE: ({ context, event }) => ({
      context: {
        ...context,
        hoveringHandleKey: nextHoverAfterLeave(context.hoveringHandleKey, event.handleKey),
      },
    }),
    DISABLE: () => ({
      target: ".idle",
      context: {
        ...CLEARED_INTERACTION,
        hoveringHandleKey: null,
      },
    }),
  },
  states: {
    idle: {
      on: {
        START_DRAG: ({ context, event }) => enterDrag(context, event),
        KEY_STEP: ({ context, event }) => ({
          target: "stepping",
          context: {
            ...context,
            activeHandleKey: event.handleKey,
            activeHandleIndex: event.handleIndex,
            startLayout: event.startLayout.slice(),
            lastEvent: event.event,
          },
        }),
        HANDLE_UNMOUNT: ({ context, event }) => handleUnmount(context, event.handleKey, false),
      },
    },
    dragging: {
      on: {
        DRAG_MOVE: ({ context, event }) => ({
          context: {
            ...context,
            lastEvent: event.event ?? context.lastEvent,
          },
        }),
        DRAG_END: ({ context }) => ({
          target: "idle",
          context: {
            ...context,
            ...CLEARED_INTERACTION,
          },
        }),
        DRAG_CANCEL: ({ context }) => ({
          target: "idle",
          context: {
            ...context,
            ...CLEARED_INTERACTION,
          },
        }),
        HANDLE_UNMOUNT: ({ context, event }) => handleUnmount(context, event.handleKey, true),
      },
    },
    stepping: {
      on: {
        KEY_STEP: ({ context, event }) => ({
          context:
            context.activeHandleKey === event.handleKey
              ? {
                  ...context,
                  activeHandleIndex: event.handleIndex,
                  lastEvent: event.event ?? context.lastEvent,
                }
              : {
                  ...context,
                  activeHandleKey: event.handleKey,
                  activeHandleIndex: event.handleIndex,
                  startLayout: event.startLayout.slice(),
                  lastEvent: event.event,
                },
        }),
        START_DRAG: ({ context, event }) => enterDrag(context, event),
        END_KEYS: ({ context }) => ({
          target: "idle",
          context: {
            ...context,
            ...CLEARED_INTERACTION,
          },
        }),
        HANDLE_UNMOUNT: ({ context, event }) => handleUnmount(context, event.handleKey, true),
      },
    },
  },
});

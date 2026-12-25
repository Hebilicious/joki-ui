/* XState v6 parallel machine for JokiScrollArea: owns per-axis scrollbar visibility,
   scroll activity timers, hide delays, thumb drag state, and stick-to-end following.

   Behavioral design follows ui-sdk's scroll-area primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/scroll-area/scroll-area-view.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { createCallbackLogic, setup, types, type SnapshotFrom } from "xstate";
import {
  followsEnd,
  normalizeHideDelay,
  SCROLL_END_DELAY_MS,
  scrollbarShown,
  type ScrollAreaAxis,
  type ScrollAreaType,
} from "./scroll-area-geometry.js";

export interface ScrollAreaMachineInput {
  readonly initialType: ScrollAreaType;
  readonly initialScrollHideDelay: number;
  readonly initialStickToEnd: boolean;
  readonly getWindow: () => Window | undefined;
  readonly now: () => number;
}

export interface ScrollAreaMachineContext {
  readonly input: ScrollAreaMachineInput;
  readonly type: ScrollAreaType;
  readonly scrollHideDelay: number;
  readonly stickToEnd: boolean;
  readonly overflowX: boolean;
  readonly overflowY: boolean;
  readonly hovering: boolean;
  readonly lastScrollAtX: number;
  readonly lastScrollAtY: number;
  readonly scrollEndWaitX: number;
  readonly scrollEndWaitY: number;
}

interface TimeoutInput {
  readonly delay: number;
  readonly eventType: "SCROLL_END" | "HIDE_TIMEOUT";
  readonly axis: ScrollAreaAxis;
  readonly getWindow: () => Window | undefined;
}

const windowTimeoutActor = createCallbackLogic<{ type: never }, TimeoutInput>(
  ({ input, sendBack }) => {
    const timerHost =
      input.getWindow() ?? (typeof window === "undefined" ? undefined : window);
    if (timerHost === undefined) return () => {};
    const id = timerHost.setTimeout(() => {
      sendBack({ type: input.eventType, axis: input.axis });
    }, Math.max(0, input.delay));
    return () => {
      timerHost.clearTimeout(id);
    };
  },
);

function overflowFor(context: ScrollAreaMachineContext, axis: ScrollAreaAxis): boolean {
  return axis === "x" ? context.overflowX : context.overflowY;
}

function shouldStayVisible(context: ScrollAreaMachineContext, axis: ScrollAreaAxis): boolean {
  return scrollbarShown(context.type, {
    overflow: overflowFor(context, axis),
    hovering: context.hovering,
    scrolling: false,
    dragging: false,
  });
}

function shouldDelayHide(context: ScrollAreaMachineContext, axis: ScrollAreaAxis): boolean {
  return (
    overflowFor(context, axis) &&
    (context.type === "scroll" || context.type === "hover") &&
    context.scrollHideDelay > 0
  );
}

function withScrollActivity(
  context: ScrollAreaMachineContext,
  axis: ScrollAreaAxis,
  now: number,
  wait = SCROLL_END_DELAY_MS,
): ScrollAreaMachineContext {
  return axis === "x"
    ? { ...context, lastScrollAtX: now, scrollEndWaitX: wait }
    : { ...context, lastScrollAtY: now, scrollEndWaitY: wait };
}

function remainingScrollWait(context: ScrollAreaMachineContext, axis: ScrollAreaAxis): number {
  const lastScrollAt = axis === "x" ? context.lastScrollAtX : context.lastScrollAtY;
  return SCROLL_END_DELAY_MS - (context.input.now() - lastScrollAt);
}

function createAxisRegion<Region extends "axisX" | "axisY">(axis: ScrollAreaAxis, region: Region) {
  const regionPath = `#jokiScrollArea.${region}` as const;
  const hidingTarget = `${regionPath}.hiding` as const;
  const hiddenTarget = `${regionPath}.hidden` as const;
  const scrollWait = (context: ScrollAreaMachineContext) =>
    axis === "x" ? context.scrollEndWaitX : context.scrollEndWaitY;

  const settleFromVisible = (context: ScrollAreaMachineContext) => {
    if (shouldStayVisible(context, axis)) return { target: "idle" as const };
    return shouldDelayHide(context, axis)
      ? { target: hidingTarget }
      : { target: hiddenTarget };
  };

  return {
    initial: "hidden" as const,
    states: {
      hidden: {
        always: ({ context }: { readonly context: ScrollAreaMachineContext }) =>
          shouldStayVisible(context, axis) ? { target: "visible.idle" as const } : undefined,
        on: {
          SCROLL_ACTIVITY: ({
            context,
            event,
          }: {
            readonly context: ScrollAreaMachineContext;
            readonly event: { readonly axis: ScrollAreaAxis; readonly now: number };
          }) => {
            if (event.axis !== axis) return undefined;
            if (!overflowFor(context, axis) && context.type !== "always") return undefined;
            return {
              target: "visible.scrolling" as const,
              context: withScrollActivity(context, axis, event.now),
            };
          },
          DRAG_START: ({ event }: { readonly event: { readonly axis: ScrollAreaAxis } }) =>
            event.axis === axis ? { target: "visible.dragging" as const } : undefined,
        },
      },

      hiding: {
        invoke: {
          src: "windowTimeout" as const,
          input: ({ context }: { readonly context: ScrollAreaMachineContext }) => ({
            delay: context.scrollHideDelay,
            eventType: "HIDE_TIMEOUT" as const,
            axis,
            getWindow: context.input.getWindow,
          }),
        },
        always: ({ context }: { readonly context: ScrollAreaMachineContext }) => {
          if (shouldStayVisible(context, axis)) return { target: "visible.idle" as const };
          if (!shouldDelayHide(context, axis)) return { target: "hidden" as const };
          return undefined;
        },
        on: {
          HIDE_TIMEOUT: ({ event }: { readonly event: { readonly axis: ScrollAreaAxis } }) =>
            event.axis === axis ? { target: "hidden" as const } : undefined,
          SCROLL_ACTIVITY: ({
            context,
            event,
          }: {
            readonly context: ScrollAreaMachineContext;
            readonly event: { readonly axis: ScrollAreaAxis; readonly now: number };
          }) => {
            if (event.axis !== axis) return undefined;
            if (!overflowFor(context, axis) && context.type !== "always") return undefined;
            return {
              target: "visible.scrolling" as const,
              context: withScrollActivity(context, axis, event.now),
            };
          },
          DRAG_START: ({ event }: { readonly event: { readonly axis: ScrollAreaAxis } }) =>
            event.axis === axis ? { target: "visible.dragging" as const } : undefined,
        },
      },

      visible: {
        initial: "idle" as const,
        states: {
          idle: {
            always: ({ context }: { readonly context: ScrollAreaMachineContext }) => {
              if (shouldStayVisible(context, axis)) return undefined;
              return shouldDelayHide(context, axis)
                ? { target: hidingTarget }
                : { target: hiddenTarget };
            },
            on: {
              SCROLL_ACTIVITY: ({
                context,
                event,
              }: {
                readonly context: ScrollAreaMachineContext;
                readonly event: { readonly axis: ScrollAreaAxis; readonly now: number };
              }) => {
                if (event.axis !== axis) return undefined;
                if (!overflowFor(context, axis) && context.type !== "always") return undefined;
                return {
                  target: "scrolling" as const,
                  context: withScrollActivity(context, axis, event.now),
                };
              },
              DRAG_START: ({ event }: { readonly event: { readonly axis: ScrollAreaAxis } }) =>
                event.axis === axis ? { target: "dragging" as const } : undefined,
            },
          },

          scrolling: {
            invoke: {
              src: "windowTimeout" as const,
              input: ({ context }: { readonly context: ScrollAreaMachineContext }) => ({
                delay: scrollWait(context),
                eventType: "SCROLL_END" as const,
                axis,
                getWindow: context.input.getWindow,
              }),
            },
            always: ({ context }: { readonly context: ScrollAreaMachineContext }) =>
              !overflowFor(context, axis) && context.type !== "always"
                ? { target: hiddenTarget }
                : undefined,
            on: {
              SCROLL_ACTIVITY: ({
                context,
                event,
              }: {
                readonly context: ScrollAreaMachineContext;
                readonly event: { readonly axis: ScrollAreaAxis; readonly now: number };
              }) => {
                if (event.axis !== axis) return undefined;
                return {
                  context: withScrollActivity(context, axis, event.now, scrollWait(context)),
                };
              },
              SCROLL_END: ({
                context,
                event,
              }: {
                readonly context: ScrollAreaMachineContext;
                readonly event: { readonly axis: ScrollAreaAxis };
              }) => {
                if (event.axis !== axis) return undefined;
                const remaining = remainingScrollWait(context, axis);
                if (remaining > 0) {
                  return {
                    target: "scrolling" as const,
                    reenter: true as const,
                    context: withScrollActivity(
                      context,
                      axis,
                      axis === "x" ? context.lastScrollAtX : context.lastScrollAtY,
                      remaining,
                    ),
                  };
                }
                return settleFromVisible(context);
              },
              DRAG_START: ({ event }: { readonly event: { readonly axis: ScrollAreaAxis } }) =>
                event.axis === axis ? { target: "draggingScrolling" as const } : undefined,
            },
          },

          dragging: {
            on: {
              SCROLL_ACTIVITY: ({
                context,
                event,
              }: {
                readonly context: ScrollAreaMachineContext;
                readonly event: { readonly axis: ScrollAreaAxis; readonly now: number };
              }) => {
                if (event.axis !== axis) return undefined;
                return {
                  target: "draggingScrolling" as const,
                  context: withScrollActivity(context, axis, event.now),
                };
              },
              DRAG_START: ({
                context,
                event,
              }: {
                readonly context: ScrollAreaMachineContext;
                readonly event: { readonly axis: ScrollAreaAxis };
              }) => (event.axis === axis ? undefined : settleFromVisible(context)),
              DRAG_END: ({ context }: { readonly context: ScrollAreaMachineContext }) =>
                settleFromVisible(context),
            },
          },

          draggingScrolling: {
            invoke: {
              src: "windowTimeout" as const,
              input: ({ context }: { readonly context: ScrollAreaMachineContext }) => ({
                delay: scrollWait(context),
                eventType: "SCROLL_END" as const,
                axis,
                getWindow: context.input.getWindow,
              }),
            },
            on: {
              SCROLL_ACTIVITY: ({
                context,
                event,
              }: {
                readonly context: ScrollAreaMachineContext;
                readonly event: { readonly axis: ScrollAreaAxis; readonly now: number };
              }) => {
                if (event.axis !== axis) return undefined;
                return {
                  context: withScrollActivity(context, axis, event.now, scrollWait(context)),
                };
              },
              SCROLL_END: ({
                context,
                event,
              }: {
                readonly context: ScrollAreaMachineContext;
                readonly event: { readonly axis: ScrollAreaAxis };
              }) => {
                if (event.axis !== axis) return undefined;
                const remaining = remainingScrollWait(context, axis);
                if (remaining > 0) {
                  return {
                    target: "draggingScrolling" as const,
                    reenter: true as const,
                    context: withScrollActivity(
                      context,
                      axis,
                      axis === "x" ? context.lastScrollAtX : context.lastScrollAtY,
                      remaining,
                    ),
                  };
                }
                return { target: "dragging" as const };
              },
              DRAG_START: ({ event }: { readonly event: { readonly axis: ScrollAreaAxis } }) =>
                event.axis !== axis ? { target: "scrolling" as const } : undefined,
              DRAG_END: () => ({ target: "scrolling" as const }),
            },
          },
        },
      },
    },
  };
}

export const scrollAreaMachine = setup({
  schemas: {
    input: types<ScrollAreaMachineInput>(),
    context: types<ScrollAreaMachineContext>(),
    events: {
      SYNC_OPTIONS: types<{
        readonly scrollbarType: ScrollAreaType;
        readonly scrollHideDelay: number;
        readonly stickToEnd: boolean;
      }>(),
      SYNC_OVERFLOW: types<{
        readonly overflowX: boolean;
        readonly overflowY: boolean;
      }>(),
      HOVER_CHANGE: types<{ readonly hovering: boolean }>(),
      SCROLL_ACTIVITY: types<{ readonly axis: ScrollAreaAxis; readonly now: number }>(),
      SCROLL_END: types<{ readonly axis: ScrollAreaAxis }>(),
      HIDE_TIMEOUT: types<{ readonly axis: ScrollAreaAxis }>(),
      DRAG_START: types<{ readonly axis: ScrollAreaAxis }>(),
      DRAG_END: types<{}>(),
      USER_SCROLL_Y: types<{ readonly delta: number; readonly after: number }>(),
      RELEASE_STICK: types<{}>(),
      STICK_TO_END: types<{}>(),
    },
  },
  actors: {
    windowTimeout: windowTimeoutActor,
  },
}).createMachine({
  id: "jokiScrollArea" as const,
  type: "parallel",
  context: ({ input }) => ({
    input,
    type: input.initialType,
    scrollHideDelay: normalizeHideDelay(input.initialScrollHideDelay),
    stickToEnd: input.initialStickToEnd,
    overflowX: false,
    overflowY: false,
    hovering: false,
    lastScrollAtX: 0,
    lastScrollAtY: 0,
    scrollEndWaitX: SCROLL_END_DELAY_MS,
    scrollEndWaitY: SCROLL_END_DELAY_MS,
  }),
  on: {
    SYNC_OPTIONS: ({ context, event }) => {
      const scrollHideDelay = normalizeHideDelay(event.scrollHideDelay);
      if (
        context.type === event.scrollbarType &&
        context.scrollHideDelay === scrollHideDelay &&
        context.stickToEnd === event.stickToEnd
      ) {
        return {};
      }
      return {
        context: {
          ...context,
          type: event.scrollbarType,
          scrollHideDelay,
          stickToEnd: event.stickToEnd,
        },
      };
    },
    SYNC_OVERFLOW: ({ context, event }) =>
      context.overflowX === event.overflowX && context.overflowY === event.overflowY
        ? {}
        : {
            context: {
              ...context,
              overflowX: event.overflowX,
              overflowY: event.overflowY,
            },
          },
    HOVER_CHANGE: ({ context, event }) =>
      context.hovering === event.hovering
        ? {}
        : {
            context: {
              ...context,
              hovering: event.hovering,
            },
          },
  },
  states: {
    axisX: createAxisRegion("x", "axisX"),
    axisY: createAxisRegion("y", "axisY"),
    sticking: {
      initial: "disabled",
      states: {
        disabled: {
          always: ({ context }) => (context.stickToEnd ? { target: "following" } : undefined),
        },
        following: {
          always: ({ context }) => (!context.stickToEnd ? { target: "disabled" } : undefined),
          on: {
            RELEASE_STICK: () => ({ target: "released" }),
            USER_SCROLL_Y: ({ event }) =>
              followsEnd(true, event) ? {} : { target: "released" },
          },
        },
        released: {
          always: ({ context }) => (!context.stickToEnd ? { target: "disabled" } : undefined),
          on: {
            STICK_TO_END: () => ({ target: "following" }),
            USER_SCROLL_Y: ({ event }) =>
              followsEnd(false, event) ? { target: "following" } : {},
          },
        },
      },
    },
  },
});

export type ScrollAreaSnapshot = SnapshotFrom<typeof scrollAreaMachine>;

export function isAxisVisible(snapshot: ScrollAreaSnapshot, axis: ScrollAreaAxis): boolean {
  return axis === "x"
    ? snapshot.matches({ axisX: "visible" }) || snapshot.matches({ axisX: "hiding" })
    : snapshot.matches({ axisY: "visible" }) || snapshot.matches({ axisY: "hiding" });
}

export function isAxisScrolling(snapshot: ScrollAreaSnapshot, axis: ScrollAreaAxis): boolean {
  return axis === "x"
    ? snapshot.matches({ axisX: { visible: "scrolling" } }) ||
        snapshot.matches({ axisX: { visible: "draggingScrolling" } })
    : snapshot.matches({ axisY: { visible: "scrolling" } }) ||
        snapshot.matches({ axisY: { visible: "draggingScrolling" } });
}

export function isAxisDragging(snapshot: ScrollAreaSnapshot, axis: ScrollAreaAxis): boolean {
  return axis === "x"
    ? snapshot.matches({ axisX: { visible: "dragging" } }) ||
        snapshot.matches({ axisX: { visible: "draggingScrolling" } })
    : snapshot.matches({ axisY: { visible: "dragging" } }) ||
        snapshot.matches({ axisY: { visible: "draggingScrolling" } });
}

export function isScrollAreaSticking(snapshot: ScrollAreaSnapshot): boolean {
  return snapshot.matches({ sticking: "following" });
}

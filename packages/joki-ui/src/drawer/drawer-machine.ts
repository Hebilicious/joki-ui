import { nextTick } from "vue";
import { createCallbackLogic, setup, types } from "xstate";
import type { JokiDrawerSide } from "./drawer-context.js";
import { bandSlope, constrainExtent, DRAWER_PHYSICS, shouldDismiss } from "./drawer-gesture.js";

export interface SettleMotion {
  readonly from: number;
  readonly to: number;
  readonly velocity: number;
  readonly response: number;
  readonly dampingRatio: number;
}

export interface DrawerGestureInput {
  readonly getElement: () => HTMLDialogElement | null;
  readonly isOpen: () => boolean;
  readonly isDismissible: () => boolean;
  readonly isReducedMotion: () => boolean;
  readonly shouldYieldToScroll: (target: EventTarget | null, side: JokiDrawerSide, dy: number) => boolean;
  readonly attachPointer: (time: number, y: number) => void;
  readonly detachPointer: () => void;
  readonly beginDrag: (pointerId: number, side: JokiDrawerSide, size: number, extent: number) => void;
  readonly updateDrag: (side: JokiDrawerSide, size: number, extent: number) => void;
  readonly endDrag: () => void;
  readonly startSettle: (side: JokiDrawerSide, size: number, motion: SettleMotion) => void;
  readonly finishSettle: () => void;
  readonly startDismiss: (side: JokiDrawerSide, size: number, motion: SettleMotion) => void;
  readonly stopAnimation: () => void;
  readonly clearPosition: (open: boolean) => void;
}

interface DrawerGestureContext {
  readonly input: DrawerGestureInput;
  readonly side: JokiDrawerSide;
  readonly size: number;
  readonly extent: number;
  readonly pointerId: number | null;
  readonly originTarget: EventTarget | null;
  readonly originX: number;
  readonly originY: number;
  readonly originTime: number;
  readonly slop: number;
  readonly anchorY: number;
  readonly anchorExtent: number;
  readonly settle: SettleMotion | null;
}

type DrawerGestureEvent =
  | {
      readonly type: "POINTER_DOWN";
      readonly pointerId: number;
      readonly target: EventTarget | null;
      readonly x: number;
      readonly y: number;
      readonly slop: number;
      readonly side: JokiDrawerSide;
      readonly size: number;
      readonly extent: number;
      readonly time: number;
    }
  | { readonly type: "POINTER_MOVE"; readonly pointerId: number; readonly x: number; readonly y: number }
  | { readonly type: "POINTER_UP"; readonly pointerId: number; readonly velocity: number }
  | { readonly type: "POINTER_CANCEL"; readonly pointerId: number }
  | { readonly type: "SETTLED" }
  | { readonly type: "EXIT_COMPLETE"; readonly open: boolean }
  | { readonly type: "DISMISS_REJECTED" }
  | { readonly type: "OPEN_CHANGED"; readonly open: boolean }
  | { readonly type: "SIDE_CHANGED"; readonly open: boolean }
  | { readonly type: "ARM_CLICK_SUPPRESSION" }
  | { readonly type: "CLICK_DISARMED" };

type Payload<Type extends DrawerGestureEvent["type"]> = Omit<Extract<DrawerGestureEvent, { type: Type }>, "type">;

function makeSettleMotion(from: number, to: number, velocity: number): SettleMotion {
  const hasMomentum = Math.abs(velocity) >= DRAWER_PHYSICS.minFlingVelocity;
  return {
    from,
    to,
    velocity,
    response: DRAWER_PHYSICS.response,
    dampingRatio: hasMomentum ? DRAWER_PHYSICS.momentumDampingRatio : DRAWER_PHYSICS.dampingRatio,
  };
}

const confirmDismissActor = createCallbackLogic<{ type: never }, { readonly isOpen: () => boolean }>(
  ({ input, sendBack }) => {
    let active = true;
    void nextTick().then(() => {
      if (active && input.isOpen()) sendBack({ type: "DISMISS_REJECTED" });
    });
    return () => {
      active = false;
    };
  },
);

const suppressNextClickActor = createCallbackLogic<
  { type: never },
  { readonly getElement: () => HTMLDialogElement | null }
>(({ input, sendBack }) => {
  const doc = input.getElement()?.ownerDocument ?? (typeof document === "undefined" ? null : document);
  if (doc === null) {
    queueMicrotask(() => sendBack({ type: "CLICK_DISARMED" }));
    return () => {};
  }
  let active = true;
  const finish = () => {
    if (!active) return;
    active = false;
    doc.removeEventListener("click", onClick, true);
    clearTimeout(timer);
    sendBack({ type: "CLICK_DISARMED" });
  };
  const onClick = (event: MouseEvent) => {
    const dialog = input.getElement();
    if (dialog !== null && event.target instanceof Node && !dialog.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    finish();
  };
  doc.addEventListener("click", onClick, true);
  const timer = setTimeout(finish, 0);
  return () => {
    active = false;
    doc.removeEventListener("click", onClick, true);
    clearTimeout(timer);
  };
});

export const drawerGestureMachine = setup({
  schemas: {
    input: types<DrawerGestureInput>(),
    context: types<DrawerGestureContext>(),
    events: {
      POINTER_DOWN: types<Payload<"POINTER_DOWN">>(),
      POINTER_MOVE: types<Payload<"POINTER_MOVE">>(),
      POINTER_UP: types<Payload<"POINTER_UP">>(),
      POINTER_CANCEL: types<Payload<"POINTER_CANCEL">>(),
      SETTLED: types<Payload<"SETTLED">>(),
      EXIT_COMPLETE: types<Payload<"EXIT_COMPLETE">>(),
      DISMISS_REJECTED: types<Payload<"DISMISS_REJECTED">>(),
      OPEN_CHANGED: types<Payload<"OPEN_CHANGED">>(),
      SIDE_CHANGED: types<Payload<"SIDE_CHANGED">>(),
      ARM_CLICK_SUPPRESSION: types<Payload<"ARM_CLICK_SUPPRESSION">>(),
      CLICK_DISARMED: types<Payload<"CLICK_DISARMED">>(),
    },
  },
  actors: {
    confirmDismiss: confirmDismissActor,
    suppressNextClick: suppressNextClickActor,
  },
  actions: {
    attachPointer: ({ context }: { context: DrawerGestureContext }) =>
      context.input.attachPointer(context.originTime, context.originY),
    detachPointer: ({ context }: { context: DrawerGestureContext }) => context.input.detachPointer(),
    beginDrag: ({ context }: { context: DrawerGestureContext }) => {
      if (context.pointerId !== null) {
        context.input.beginDrag(context.pointerId, context.side, context.size, context.extent);
      }
    },
    updateDrag: ({ context }: { context: DrawerGestureContext }) =>
      context.input.updateDrag(context.side, context.size, context.extent),
    endDrag: ({ context }: { context: DrawerGestureContext }) => context.input.endDrag(),
    startSettle: ({ context }: { context: DrawerGestureContext }) => {
      if (context.settle !== null) {
        context.input.startSettle(context.side, context.size, context.settle);
      }
    },
    finishSettle: ({ context }: { context: DrawerGestureContext }) => context.input.finishSettle(),
    startDismiss: ({ context }: { context: DrawerGestureContext }) => {
      if (context.settle !== null) {
        context.input.startDismiss(context.side, context.size, context.settle);
      }
    },
    stopAnimation: ({ context }: { context: DrawerGestureContext }) => context.input.stopAnimation(),
    clearPosition: ({ context, event }: { context: DrawerGestureContext; event: DrawerGestureEvent }) => {
      const isOpen =
        event.type === "OPEN_CHANGED" || event.type === "SIDE_CHANGED" || event.type === "EXIT_COMPLETE"
          ? event.open
          : context.input.isOpen();
      context.input.clearPosition(isOpen);
    },
  },
}).createMachine({
  id: "drawerGesture" as const,
  type: "parallel",
  context: ({ input }) => ({
    input,
    side: "bottom",
    size: 0,
    extent: 0,
    pointerId: null,
    originTarget: null,
    originX: 0,
    originY: 0,
    originTime: 0,
    slop: DRAWER_PHYSICS.mouseSlop,
    anchorY: 0,
    anchorExtent: 0,
    settle: null,
  }),
  states: {
    gesture: {
      initial: "idle",
      on: {
        OPEN_CHANGED: (args, enq) => {
          enq(args.actions.clearPosition, args);
          return { target: ".idle" };
        },
        SIDE_CHANGED: (args, enq) => {
          enq(args.actions.clearPosition, args);
          return { target: ".idle" };
        },
      },
      states: {
        idle: {
          on: {
            POINTER_DOWN: ({ context, event }) => ({
              target: "active.pending",
              context: {
                ...context,
                side: event.side,
                size: event.size,
                extent: event.size,
                pointerId: event.pointerId,
                originTarget: event.target,
                originX: event.x,
                originY: event.y,
                originTime: event.time,
                slop: event.slop,
                anchorY: event.y,
                anchorExtent: event.size,
                settle: null,
              },
            }),
            EXIT_COMPLETE: (args, enq) => {
              enq(args.actions.clearPosition, args);
              return {};
            },
            SIDE_CHANGED: () => ({}),
          },
        },
        active: {
          entry: (args, enq) => {
            enq(args.actions.attachPointer, args);
          },
          exit: (args, enq) => {
            enq(args.actions.detachPointer, args);
            return { context: { ...args.context, pointerId: null, originTarget: null } };
          },
          initial: "pending",
          states: {
            pending: {
              on: {
                POINTER_MOVE: (args, enq) => {
                  const { context, event } = args;
                  if (event.pointerId !== context.pointerId) return undefined;
                  const dx = event.x - context.originX;
                  const dy = event.y - context.originY;
                  if (Math.max(Math.abs(dx), Math.abs(dy)) < context.slop) return undefined;
                  if (Math.abs(dx) > Math.abs(dy) || context.input.shouldYieldToScroll(context.originTarget, context.side, dy)) {
                    return Math.abs(context.size - context.extent) >= 0.5
                      ? settleOrIdle(args, enq, context.extent, 0)
                      : { target: "#drawerGesture.gesture.idle" };
                  }
                  const anchorY = context.originY + Math.sign(dy) * context.slop;
                  const extent = constrainExtent(context.anchorExtent + (anchorY - event.y), context.size, context.input.isDismissible());
                  return {
                    target: "dragging",
                    context: { ...context, anchorY, extent },
                  };
                },
                POINTER_UP: (args, enq) => {
                  if (args.event.pointerId !== args.context.pointerId) return undefined;
                  return Math.abs(args.context.size - args.context.extent) >= 0.5
                    ? settleOrIdle(args, enq, args.context.extent, 0)
                    : { target: "#drawerGesture.gesture.idle" };
                },
                POINTER_CANCEL: (args, enq) => {
                  if (args.event.pointerId !== args.context.pointerId) return undefined;
                  return Math.abs(args.context.size - args.context.extent) >= 0.5
                    ? settleOrIdle(args, enq, args.context.extent, 0)
                    : { target: "#drawerGesture.gesture.idle" };
                },
              },
            },
            dragging: {
              entry: (args, enq) => {
                enq(args.actions.beginDrag, args);
              },
              exit: (args, enq) => {
                enq(args.actions.endDrag, args);
              },
              on: {
                POINTER_MOVE: (args, enq) => {
                  if (args.event.pointerId !== args.context.pointerId) return undefined;
                  const extent = constrainExtent(
                    args.context.anchorExtent + (args.context.anchorY - args.event.y),
                    args.context.size,
                    args.context.input.isDismissible(),
                  );
                  const nextContext = { ...args.context, extent };
                  enq(args.actions.updateDrag, { ...args, context: nextContext });
                  return { context: nextContext };
                },
                POINTER_UP: (args, enq) => {
                  if (args.event.pointerId !== args.context.pointerId) return undefined;
                  enq.raise({ type: "ARM_CLICK_SUPPRESSION" });
                  const dismissible = args.context.input.isDismissible();
                  const extentVelocity = -args.event.velocity * bandSlope(args.context.extent, args.context.size, dismissible);
                  if (dismissible && shouldDismiss(args.context.extent, args.context.size, extentVelocity)) {
                    const motion = makeSettleMotion(args.context.extent, 0, extentVelocity);
                    const nextContext = { ...args.context, settle: motion };
                    enq(args.actions.startDismiss, { ...args, context: nextContext });
                    return { target: "#drawerGesture.gesture.dismissing", context: nextContext };
                  }
                  return settleOrIdle(args, enq, args.context.extent, extentVelocity);
                },
                POINTER_CANCEL: (args, enq) => {
                  if (args.event.pointerId !== args.context.pointerId) return undefined;
                  return settleOrIdle(args, enq, args.context.extent, 0);
                },
              },
            },
          },
        },
        settling: {
          exit: (args, enq) => {
            enq(args.actions.stopAnimation, args);
            return { context: { ...args.context, settle: null } };
          },
          on: {
            SETTLED: (args, enq) => {
              enq(args.actions.finishSettle, args);
              return { target: "idle", context: { ...args.context, extent: args.context.size } };
            },
            POINTER_DOWN: (args, enq) => {
              const { context, event } = args;
              const nextContext: DrawerGestureContext = {
                ...context,
                side: event.side,
                size: event.size,
                extent: event.extent,
                pointerId: event.pointerId,
                originTarget: event.target,
                originX: event.x,
                originY: event.y,
                originTime: event.time,
                slop: event.slop,
                anchorY: event.y,
                anchorExtent: event.extent,
              };
              enq(args.actions.updateDrag, { ...args, context: nextContext });
              return { target: "active.pending", context: nextContext };
            },
          },
        },
        dismissing: {
          invoke: {
            src: "confirmDismiss",
            input: ({ context }) => ({ isOpen: context.input.isOpen }),
          },
          exit: (args, enq) => {
            enq(args.actions.stopAnimation, args);
            return { context: { ...args.context, settle: null } };
          },
          on: {
            EXIT_COMPLETE: (args, enq) => {
              enq(args.actions.clearPosition, args);
              return { target: "idle" };
            },
            OPEN_CHANGED: (args, enq) => {
              if (!args.event.open) return {};
              enq(args.actions.clearPosition, args);
              return { target: "idle" };
            },
            DISMISS_REJECTED: (args, enq) => settleOrIdle(args, enq, Math.max(0, args.context.extent), 0),
          },
        },
      },
    },
    clickSuppression: {
      initial: "idle",
      states: {
        idle: {
          on: {
            ARM_CLICK_SUPPRESSION: () => ({ target: "armed" }),
          },
        },
        armed: {
          invoke: {
            src: "suppressNextClick",
            input: ({ context }) => ({ getElement: context.input.getElement }),
          },
          on: {
            ARM_CLICK_SUPPRESSION: () => ({ target: "armed", reenter: true }),
            POINTER_DOWN: () => ({ target: "idle" }),
            CLICK_DISARMED: () => ({ target: "idle" }),
          },
        },
      },
    },
  },
});

function settleOrIdle(
  args: {
    readonly context: DrawerGestureContext;
    readonly actions: {
      readonly finishSettle: (a: { context: DrawerGestureContext }) => void;
      readonly startSettle: (a: { context: DrawerGestureContext }) => void;
    };
  },
  enq: (action: (a: { context: DrawerGestureContext }) => void, a: { context: DrawerGestureContext }) => void,
  from: number,
  velocity: number,
) {
  const motion = makeSettleMotion(from, args.context.size, velocity);
  if (args.context.input.isReducedMotion() || (Math.abs(motion.to - motion.from) < 0.5 && motion.velocity === 0)) {
    enq(args.actions.finishSettle, args);
    return { target: "#drawerGesture.gesture.idle" as const, context: { ...args.context, extent: args.context.size } };
  }
  const nextContext = { ...args.context, extent: from, settle: motion };
  enq(args.actions.startSettle, { context: nextContext });
  return { target: "#drawerGesture.gesture.settling" as const, context: nextContext };
}

import { setup, types } from "xstate";
import type { JokiDrawerSide } from "./drawer-context.js";
import {
  bandSlope,
  constrainExtent,
  DRAWER_PHYSICS,
  shouldDismiss,
  solveSpring,
  unconstrainExtent,
} from "./drawer-gesture.js";

export interface SettleMotion {
  readonly from: number;
  readonly to: number;
  readonly velocity: number;
  readonly response: number;
  readonly dampingRatio: number;
  readonly startTime: number;
}

export interface DrawerGestureInput {
  readonly attachPointer: () => void;
  readonly detachPointer: () => void;
  readonly beginDrag: (pointerId: number, side: JokiDrawerSide, size: number, extent: number) => void;
  readonly updateDrag: (side: JokiDrawerSide, size: number, extent: number) => void;
  readonly endDrag: () => void;
  readonly swallowClick: () => void;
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
  readonly originX: number;
  readonly originY: number;
  readonly slop: number;
  readonly anchorY: number;
  readonly anchorExtent: number;
  readonly lastY: number;
  readonly settle: SettleMotion | null;
}

type DrawerGestureEvent =
  | {
      readonly type: "POINTER_DOWN";
      readonly pointerId: number;
      readonly x: number;
      readonly y: number;
      readonly slop: number;
      readonly side: JokiDrawerSide;
      readonly size: number;
      readonly time: number;
      readonly dismissible: boolean;
    }
  | {
      readonly type: "POINTER_MOVE";
      readonly pointerId: number;
      readonly x: number;
      readonly y: number;
      readonly dismissible: boolean;
      readonly shouldYieldToScroll: (dy: number) => boolean;
    }
  | {
      readonly type: "POINTER_UP";
      readonly pointerId: number;
      readonly time: number;
      readonly velocity: number;
      readonly dismissible: boolean;
      readonly reducedMotion: boolean;
    }
  | {
      readonly type: "POINTER_CANCEL";
      readonly pointerId: number;
      readonly time: number;
      readonly reducedMotion: boolean;
    }
  | { readonly type: "SETTLED" }
  | { readonly type: "RESET"; readonly open: boolean };

type Payload<Type extends DrawerGestureEvent["type"]> = Omit<Extract<DrawerGestureEvent, { type: Type }>, "type">;

function liveExtent(settle: SettleMotion | null, fallback: number, time: number): number {
  if (settle === null) return fallback;
  const solver = solveSpring(settle.response, settle.dampingRatio, settle.from - settle.to, settle.velocity);
  return settle.to + solver.position(Math.max(0, time - settle.startTime));
}

function makeSettleMotion(from: number, to: number, velocity: number, startTime: number): SettleMotion {
  const hasMomentum = Math.abs(velocity) >= DRAWER_PHYSICS.minFlingVelocity;
  return {
    from,
    to,
    velocity,
    response: DRAWER_PHYSICS.response,
    dampingRatio: hasMomentum ? DRAWER_PHYSICS.momentumDampingRatio : DRAWER_PHYSICS.dampingRatio,
    startTime,
  };
}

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
      RESET: types<Payload<"RESET">>(),
    },
  },
  actions: {
    attachPointer: ({ context }: { context: DrawerGestureContext }) => context.input.attachPointer(),
    detachPointer: ({ context }: { context: DrawerGestureContext }) => context.input.detachPointer(),
    beginDrag: ({ context }: { context: DrawerGestureContext }) => {
      if (context.pointerId !== null) {
        context.input.beginDrag(context.pointerId, context.side, context.size, context.extent);
      }
    },
    updateDrag: ({ context }: { context: DrawerGestureContext }) =>
      context.input.updateDrag(context.side, context.size, context.extent),
    endDrag: ({ context }: { context: DrawerGestureContext }) => context.input.endDrag(),
    swallowClick: ({ context }: { context: DrawerGestureContext }) => context.input.swallowClick(),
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
      context.input.clearPosition(event.type === "RESET" ? event.open : false);
    },
  },
}).createMachine({
  id: "drawerGesture" as const,
  initial: "idle",
  context: ({ input }) => ({
    input,
    side: "bottom",
    size: 0,
    extent: 0,
    pointerId: null,
    originX: 0,
    originY: 0,
    slop: DRAWER_PHYSICS.mouseSlop,
    anchorY: 0,
    anchorExtent: 0,
    lastY: 0,
    settle: null,
  }),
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
            originX: event.x,
            originY: event.y,
            slop: event.slop,
            anchorY: event.y,
            anchorExtent: event.size,
            lastY: event.y,
            settle: null,
          },
        }),
        RESET: (args, enq) => {
          enq(args.actions.clearPosition, args);
          return {};
        },
      },
    },
    active: {
      entry: (args, enq) => {
        enq(args.actions.attachPointer, args);
      },
      exit: (args, enq) => {
        enq(args.actions.detachPointer, args);
        return { context: { ...args.context, pointerId: null } };
      },
      initial: "pending",
      on: {
        RESET: (args, enq) => {
          enq(args.actions.clearPosition, args);
          return { target: "#drawerGesture.idle" };
        },
      },
      states: {
        pending: {
          on: {
            POINTER_MOVE: ({ context, event }) => {
              if (event.pointerId !== context.pointerId) return undefined;
              const dx = event.x - context.originX;
              const dy = event.y - context.originY;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < context.slop) return undefined;
              if (Math.abs(dx) > Math.abs(dy) || event.shouldYieldToScroll(dy)) {
                return { target: "#drawerGesture.idle" };
              }
              const anchorY = context.originY + Math.sign(dy) * context.slop;
              const anchorExtent = context.size;
              const extent = constrainExtent(anchorExtent + (anchorY - event.y), context.size, event.dismissible);
              return {
                target: "dragging",
                context: { ...context, anchorY, anchorExtent, extent, lastY: event.y },
              };
            },
            POINTER_UP: ({ context, event }) =>
              event.pointerId === context.pointerId ? { target: "#drawerGesture.idle" } : undefined,
            POINTER_CANCEL: ({ context, event }) =>
              event.pointerId === context.pointerId ? { target: "#drawerGesture.idle" } : undefined,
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
                args.event.dismissible,
              );
              const nextContext = { ...args.context, extent, lastY: args.event.y };
              enq(args.actions.updateDrag, { ...args, context: nextContext });
              return { context: nextContext };
            },
            POINTER_UP: (args, enq) => {
              if (args.event.pointerId !== args.context.pointerId) return undefined;
              enq(args.actions.swallowClick, args);
              const extentVelocity =
                -args.event.velocity * bandSlope(args.context.extent, args.context.size, args.event.dismissible);
              if (args.event.dismissible && shouldDismiss(args.context.extent, args.context.size, extentVelocity)) {
                const motion = makeSettleMotion(args.context.extent, 0, extentVelocity, args.event.time);
                const nextContext = { ...args.context, settle: motion };
                enq(args.actions.startDismiss, { ...args, context: nextContext });
                return { target: "#drawerGesture.dismissing", context: nextContext };
              }
              const motion = makeSettleMotion(args.context.extent, args.context.size, extentVelocity, args.event.time);
              if (
                args.event.reducedMotion ||
                (Math.abs(motion.to - motion.from) < 0.5 && motion.velocity === 0)
              ) {
                enq(args.actions.finishSettle, args);
                return { target: "#drawerGesture.idle", context: { ...args.context, extent: args.context.size } };
              }
              const nextContext = { ...args.context, settle: motion };
              enq(args.actions.startSettle, { ...args, context: nextContext });
              return { target: "#drawerGesture.settling", context: nextContext };
            },
            POINTER_CANCEL: (args, enq) => {
              if (args.event.pointerId !== args.context.pointerId) return undefined;
              const motion = makeSettleMotion(args.context.extent, args.context.size, 0, args.event.time);
              if (args.event.reducedMotion || Math.abs(motion.to - motion.from) < 0.5) {
                enq(args.actions.finishSettle, args);
                return { target: "#drawerGesture.idle", context: { ...args.context, extent: args.context.size } };
              }
              const nextContext = { ...args.context, settle: motion };
              enq(args.actions.startSettle, { ...args, context: nextContext });
              return { target: "#drawerGesture.settling", context: nextContext };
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
        POINTER_DOWN: ({ context, event }) => {
          const extent = liveExtent(context.settle, context.extent, event.time);
          const anchorExtent = unconstrainExtent(extent, event.size, event.dismissible);
          return {
            target: "active.dragging",
            context: {
              ...context,
              side: event.side,
              size: event.size,
              extent,
              pointerId: event.pointerId,
              originX: event.x,
              originY: event.y,
              slop: event.slop,
              anchorY: event.y,
              anchorExtent,
              lastY: event.y,
            },
          };
        },
        RESET: (args, enq) => {
          enq(args.actions.clearPosition, args);
          return { target: "idle" };
        },
      },
    },
    dismissing: {
      exit: (args, enq) => {
        enq(args.actions.stopAnimation, args);
        return { context: { ...args.context, settle: null } };
      },
      on: {
        RESET: (args, enq) => {
          enq(args.actions.clearPosition, args);
          return { target: "idle" };
        },
      },
    },
  },
});

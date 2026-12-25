import { setup, types } from "xstate";
import type { SliderValue } from "./slider-values.js";

export type SliderValueChangeReason =
  | "track-press"
  | "drag"
  | "step-key"
  | "accessibility-adjust"
  | "reset";

export interface SliderMachineContext {
  readonly activeThumb: number | null;
  readonly lastThumb: number | null;
  readonly pointerId: number | null;
  readonly stack: readonly number[];
  readonly offset: number;
  readonly startValue: SliderValue | null;
  readonly reason: SliderValueChangeReason | null;
  readonly lastEvent: Event | undefined;
}

type SliderMachineEvent =
  | {
      readonly type: "START_PRESS";
      readonly pointerId: number;
      readonly thumb: number | null;
      readonly stack: readonly number[];
      readonly offset: number;
      readonly startValue: SliderValue;
      readonly reason: SliderValueChangeReason;
      readonly moved: boolean;
      readonly event: Event | undefined;
    }
  | {
      readonly type: "RESOLVE_STACK";
      readonly thumb: number;
      readonly moved: boolean;
      readonly event: Event | undefined;
    }
  | {
      readonly type: "DRAG_MOVE";
      readonly moved: boolean;
      readonly event: Event | undefined;
    }
  | { readonly type: "END_DRAG" }
  | {
      readonly type: "KEY_STEP";
      readonly thumb: number;
      readonly startValue: SliderValue;
      readonly moved: boolean;
      readonly event: Event | undefined;
    }
  | { readonly type: "END_KEYS" }
  | {
      readonly type: "ADJUST";
      readonly thumb: number;
      readonly moved: boolean;
    }
  | { readonly type: "LOCKED" };

type Payload<Type extends SliderMachineEvent["type"]> = Omit<Extract<SliderMachineEvent, { type: Type }>, "type">;

const CLEARED_INTERACTION = {
  activeThumb: null,
  pointerId: null,
  stack: [] as readonly number[],
  offset: 0,
  startValue: null,
  reason: null,
  lastEvent: undefined,
} as const;

function enterPress(context: SliderMachineContext, event: Extract<SliderMachineEvent, { type: "START_PRESS" }>) {
  if (event.thumb === null) {
    return {
      target: "resolvingStack" as const,
      context: {
        ...context,
        activeThumb: event.stack[0] ?? 0,
        pointerId: event.pointerId,
        stack: event.stack,
        offset: event.offset,
        startValue: event.startValue,
        reason: event.reason,
        lastEvent: event.event,
      },
    };
  }
  return {
    target: "dragging" as const,
    context: {
      ...context,
      activeThumb: event.thumb,
      lastThumb: event.moved ? event.thumb : context.lastThumb,
      pointerId: event.pointerId,
      stack: event.stack,
      offset: event.offset,
      startValue: event.startValue,
      reason: event.reason,
      lastEvent: event.event,
    },
  };
}

export const sliderMachine = setup({
  schemas: {
    context: types<SliderMachineContext>(),
    events: {
      START_PRESS: types<Payload<"START_PRESS">>(),
      RESOLVE_STACK: types<Payload<"RESOLVE_STACK">>(),
      DRAG_MOVE: types<Payload<"DRAG_MOVE">>(),
      END_DRAG: types<Payload<"END_DRAG">>(),
      KEY_STEP: types<Payload<"KEY_STEP">>(),
      END_KEYS: types<Payload<"END_KEYS">>(),
      ADJUST: types<Payload<"ADJUST">>(),
      LOCKED: types<Payload<"LOCKED">>(),
    },
  },
}).createMachine({
  id: "slider" as const,
  initial: "idle",
  context: {
    ...CLEARED_INTERACTION,
    lastThumb: null,
  },
  on: {
    ADJUST: ({ context, event }) => ({
      context: {
        ...context,
        lastThumb: event.moved ? event.thumb : context.lastThumb,
      },
    }),
  },
  states: {
    idle: {
      on: {
        START_PRESS: ({ context, event }) => enterPress(context, event),
        KEY_STEP: ({ context, event }) => ({
          target: "stepping",
          context: {
            ...context,
            activeThumb: event.thumb,
            lastThumb: event.moved ? event.thumb : context.lastThumb,
            startValue: event.startValue,
            reason: "step-key",
            lastEvent: event.event,
          },
        }),
      },
    },
    resolvingStack: {
      on: {
        RESOLVE_STACK: ({ context, event }) => ({
          target: "dragging",
          context: {
            ...context,
            activeThumb: event.thumb,
            lastThumb: event.moved ? event.thumb : context.lastThumb,
            reason: event.moved ? "drag" : context.reason,
            lastEvent: event.event,
          },
        }),
        END_DRAG: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_INTERACTION },
        }),
        LOCKED: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_INTERACTION },
        }),
      },
    },
    dragging: {
      on: {
        DRAG_MOVE: ({ context, event }) => ({
          context: event.moved
            ? {
                ...context,
                lastThumb: context.activeThumb,
                reason: "drag",
                lastEvent: event.event,
              }
            : context,
        }),
        END_DRAG: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_INTERACTION },
        }),
        LOCKED: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_INTERACTION },
        }),
      },
    },
    stepping: {
      on: {
        KEY_STEP: ({ context, event }) => ({
          context: {
            ...context,
            activeThumb: event.thumb,
            lastThumb: event.moved ? event.thumb : context.lastThumb,
            startValue: context.activeThumb === event.thumb ? context.startValue : event.startValue,
            reason: "step-key",
            lastEvent: event.event,
          },
        }),
        START_PRESS: ({ context, event }) => enterPress(context, event),
        END_KEYS: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_INTERACTION },
        }),
        LOCKED: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_INTERACTION },
        }),
      },
    },
  },
});

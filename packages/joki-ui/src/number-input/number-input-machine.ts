import { setup, types } from "xstate";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type NumberInputValueChangeReason =
  | "input-change"
  | "input-commit"
  | "step-key"
  | "increment-press"
  | "decrement-press"
  | "wheel"
  | "reset"
  | (string & {});

export interface NumberInputValueChangeDetails {
  readonly reason: NumberInputValueChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface NumberInputValueCommitDetails {
  readonly reason: NumberInputValueChangeReason;
  readonly event?: Event | undefined;
}

export type HoldInputKind = "mouse" | "touch" | "pen";

export interface PendingInteraction {
  readonly next: number | null;
  readonly reason: NumberInputValueChangeReason;
  readonly event?: Event | undefined;
}

export interface OptimisticValue {
  readonly requested: number | null;
  readonly fromProp: number | null;
}

export interface HoldTickPayload {
  readonly direction: 1 | -1;
  readonly inside: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly event: Event;
}

export interface HoldEndPayload {
  readonly tap: boolean;
  readonly direction: 1 | -1;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly startValue: number | null;
  readonly pending: PendingInteraction | null;
  readonly event: Event;
}

export interface CommitPayload {
  readonly startValue: number | null;
  readonly pending: PendingInteraction | null;
  readonly event?: Event | undefined;
}

export interface NumberInputMachineInput {
  readonly onCommit: (payload: CommitPayload) => void;
  readonly onHoldTick: (payload: HoldTickPayload) => void;
  readonly onHoldEnd: (payload: HoldEndPayload) => void;
  readonly onHoldCleanup: () => void;
}

interface HoldState {
  readonly direction: 1 | -1;
  readonly input: HoldInputKind;
  readonly inside: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly event: Event;
}

interface NumberInputMachineContext {
  readonly input: NumberInputMachineInput;
  readonly textDirty: boolean;
  readonly optimistic: OptimisticValue | null;
  readonly startValue: number | null;
  readonly pending: PendingInteraction | null;
  readonly wheelEvent: Event | null;
  readonly hold: HoldState | null;
}

const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 60;
const WHEEL_COMMIT_DELAY_MS = 300;

function clearInteraction(context: NumberInputMachineContext, clearDirty = true): NumberInputMachineContext {
  return {
    ...context,
    textDirty: clearDirty ? false : context.textDirty,
    startValue: null,
    pending: null,
    wheelEvent: null,
    hold: null,
  };
}

function commitToIdle(
  args: {
    readonly context: NumberInputMachineContext;
    readonly actions: {
      readonly commit: (a: { context: NumberInputMachineContext }, params: CommitPayload) => void;
    };
  },
  enq: (
    action: (a: { context: NumberInputMachineContext }, params: CommitPayload) => void,
    a: { context: NumberInputMachineContext },
    params: CommitPayload,
  ) => void,
  event?: Event,
) {
  if (args.context.pending !== null) {
    enq(args.actions.commit, args, {
      startValue: args.context.startValue,
      pending: args.context.pending,
      event,
    });
  }
  return {
    target: "#numberInput.idle",
    context: clearInteraction(args.context),
  };
}

function completeHold(
  args: {
    readonly context: NumberInputMachineContext;
    readonly event: { readonly event: Event; readonly canceled: boolean };
    readonly actions: {
      readonly holdEnd: (a: { context: NumberInputMachineContext }, params: HoldEndPayload) => void;
    };
  },
  enq: (
    action: (a: { context: NumberInputMachineContext }, params: HoldEndPayload) => void,
    a: { context: NumberInputMachineContext },
    params: HoldEndPayload,
  ) => void,
  allowTap: boolean,
) {
  const { context, event } = args;
  const hold = context.hold;
  if (hold !== null) {
    const tap =
      allowTap && !event.canceled && (hold.input === "touch" || hold.input === "pen") && hold.inside;
    enq(args.actions.holdEnd, args, {
      tap,
      direction: hold.direction,
      shiftKey: hold.shiftKey,
      altKey: hold.altKey,
      startValue: context.startValue,
      pending: context.pending,
      event: event.event,
    });
  }
  return {
    target: "#numberInput.idle",
    context: clearInteraction(context, false),
  };
}

export const numberInputMachine = setup({
  schemas: {
    input: types<NumberInputMachineInput>(),
    context: types<NumberInputMachineContext>(),
    events: {
      RECORD_CHANGE: types<{
        readonly before: number | null;
        readonly next: number | null;
        readonly reason: NumberInputValueChangeReason;
        readonly event?: Event | undefined;
      }>(),
      SET_OPTIMISTIC: types<{ readonly requested: number | null; readonly fromProp: number | null }>(),
      CLEAR_OPTIMISTIC: types<{ readonly requested?: number | null }>(),
      START_EDIT: types<{}>(),
      CLEAR_DIRTY: types<{}>(),
      START_KEY_STEP: types<{}>(),
      KEY_UP: types<{ readonly event?: Event | undefined }>(),
      WHEEL_STEP: types<{ readonly event: Event }>(),
      COMMIT_NOW: types<{ readonly event?: Event | undefined }>(),
      HOLD_START: types<{
        readonly direction: 1 | -1;
        readonly input: HoldInputKind;
        readonly shiftKey: boolean;
        readonly altKey: boolean;
        readonly event: Event;
        readonly settled: boolean;
      }>(),
      HOLD_MOVE: types<{
        readonly inside: boolean;
        readonly shiftKey: boolean;
        readonly altKey: boolean;
      }>(),
      HOLD_STOP: types<{}>(),
      HOLD_END: types<{ readonly event: Event; readonly canceled: boolean }>(),
      RESET: types<{}>(),
    },
  },
  actions: {
    commit: ({ context }: { context: NumberInputMachineContext }, params: CommitPayload) => {
      context.input.onCommit(params);
    },
    holdTick: ({ context }: { context: NumberInputMachineContext }) => {
      const hold = context.hold;
      if (hold === null) return;
      context.input.onHoldTick({
        direction: hold.direction,
        inside: hold.inside,
        shiftKey: hold.shiftKey,
        altKey: hold.altKey,
        event: hold.event,
      });
    },
    holdEnd: ({ context }: { context: NumberInputMachineContext }, params: HoldEndPayload) => {
      context.input.onHoldEnd(params);
    },
    holdCleanup: ({ context }: { context: NumberInputMachineContext }) => {
      context.input.onHoldCleanup();
    },
  },
}).createMachine({
  id: "numberInput" as const,
  initial: "idle",
  context: ({ input }) => ({
    input,
    textDirty: false,
    optimistic: null,
    startValue: null,
    pending: null,
    wheelEvent: null,
    hold: null,
  }),
  on: {
    RECORD_CHANGE: ({ context, event }) => ({
      context: {
        ...context,
        startValue: context.pending === null ? event.before : context.startValue,
        pending: { next: event.next, reason: event.reason, event: event.event },
      },
    }),
    SET_OPTIMISTIC: ({ context, event }) => ({
      context: { ...context, optimistic: { requested: event.requested, fromProp: event.fromProp } },
    }),
    CLEAR_OPTIMISTIC: ({ context, event }) => ({
      context:
        event.requested === undefined || context.optimistic?.requested === event.requested
          ? { ...context, optimistic: null }
          : context,
    }),
    START_EDIT: ({ context }) => ({
      target: ".idle",
      context: { ...context, textDirty: true, wheelEvent: null },
    }),
    CLEAR_DIRTY: ({ context }) => ({
      context: context.textDirty ? { ...context, textDirty: false } : context,
    }),
    START_KEY_STEP: ({ context }) => ({
      target: ".keyStepping",
      context: { ...context, wheelEvent: null },
    }),
    WHEEL_STEP: ({ context, event }) => ({
      target: ".wheeling",
      reenter: true,
      context: { ...context, wheelEvent: event.event },
    }),
    COMMIT_NOW: (args, enq) => commitToIdle(args, enq, args.event.event),
    KEY_UP: () => ({}),
    HOLD_STOP: () => ({}),
    HOLD_END: () => ({}),
    RESET: ({ context }) => ({
      target: ".idle",
      context: { ...clearInteraction(context), optimistic: null },
    }),
    HOLD_START: ({ context, event }) => ({
      target: event.settled ? ".holding.settled" : ".holding.delaying",
      context: {
        ...context,
        wheelEvent: null,
        hold: {
          direction: event.direction,
          input: event.input,
          inside: true,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          event: event.event,
        },
      },
    }),
  },
  states: {
    idle: {},
    keyStepping: {
      on: {
        KEY_UP: (args, enq) => commitToIdle(args, enq, args.event.event),
      },
    },
    wheeling: {
      after: {
        [WHEEL_COMMIT_DELAY_MS]: (args, enq) =>
          commitToIdle(args, enq, args.context.wheelEvent ?? undefined),
      },
    },
    holding: {
      initial: "delaying",
      exit: (args, enq) => {
        enq(args.actions.holdCleanup, args);
      },
      on: {
        START_EDIT: () => ({}),
        START_KEY_STEP: () => ({}),
        WHEEL_STEP: () => ({}),
        COMMIT_NOW: () => ({}),
        HOLD_MOVE: ({ context, event }) => ({
          context:
            context.hold === null
              ? context
              : {
                  ...context,
                  hold: {
                    ...context.hold,
                    inside: event.inside,
                    shiftKey: event.shiftKey,
                    altKey: event.altKey,
                  },
                },
        }),
        HOLD_END: (args, enq) => completeHold(args, enq, false),
      },
      states: {
        delaying: {
          after: {
            [REPEAT_DELAY_MS]: (args, enq) => {
              enq(args.actions.holdTick, args);
              return { target: "repeating" };
            },
          },
          on: {
            HOLD_STOP: () => ({ target: "settled" }),
            HOLD_END: (args, enq) => completeHold(args, enq, true),
          },
        },
        repeating: {
          after: {
            [REPEAT_INTERVAL_MS]: (args, enq) => {
              enq(args.actions.holdTick, args);
              return { target: "repeating", reenter: true };
            },
          },
          on: {
            HOLD_STOP: () => ({ target: "settled" }),
          },
        },
        settled: {},
      },
    },
  },
});

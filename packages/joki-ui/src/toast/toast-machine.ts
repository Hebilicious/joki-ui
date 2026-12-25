import { createCallbackLogic, setup, types } from "xstate";
import { swipeAxis, swipeOffset, swipeOutcome, type SwipeAxis, type SwipeDirection } from "./swipe.js";
import type { ToastData, ToastItem, ToastPauseReason } from "./toaster.js";

export interface ToastCountdown {
  readonly version: number;
  readonly duration: number;
  readonly remaining: number;
  readonly startedAt: number | undefined;
}

export interface NextExpiry {
  readonly id: string;
  readonly delay: number;
}

export interface SwipeSample {
  readonly x: number;
  readonly y: number;
  readonly time: number;
}

export interface PendingSwipe {
  readonly toastId: string;
  readonly pointerId: number;
  readonly view: Window;
  readonly startX: number;
  readonly startY: number;
  readonly startTime: number;
  readonly directions: readonly SwipeDirection[];
}

export interface ActiveSwipe extends PendingSwipe {
  readonly axis: SwipeAxis;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly samples: readonly SwipeSample[];
}

export interface SwipeEndOutcome {
  readonly toastId: string;
  readonly direction: SwipeDirection | null;
  readonly event: PointerEvent;
}

export interface ToastMachineInput {
  readonly now: () => number;
  readonly onExpire: (id: string) => void;
  readonly onSwipeStart: (toastId: string, pointerId: number) => void;
  readonly onSwipeMove: (toastId: string, offset: { readonly x: number; readonly y: number }) => void;
  readonly onSwipeEnd: (outcome: SwipeEndOutcome) => void;
  readonly onSwipeCancel: (toastId: string) => void;
}

export interface ToastMachineContext {
  readonly input: ToastMachineInput;
  readonly items: readonly ToastItem[];
  readonly queuedIds: ReadonlySet<string>;
  readonly countdowns: ReadonlyMap<string, ToastCountdown>;
  readonly pauseReasons: ReadonlySet<string>;
  readonly holds: ReadonlyMap<string, string>;
  readonly nextExpiry: NextExpiry | null;
  readonly pendingSwipe: PendingSwipe | null;
  readonly activeSwipe: ActiveSwipe | null;
}

const timerTickActor = createCallbackLogic<{ type: never }, NextExpiry>(({ input, sendBack }) => {
  const timer = setTimeout(() => {
    sendBack({ type: "TOAST_EXPIRED", id: input.id });
  }, Math.max(0, input.delay));
  return () => {
    clearTimeout(timer);
  };
});

interface PointerTrackInput {
  readonly view: Window | null;
  readonly pointerId: number;
}

const trackPointerActor = createCallbackLogic<{ type: never }, PointerTrackInput>(({ input, sendBack }) => {
  const { view, pointerId } = input;
  if (!view) return () => {};
  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    sendBack({
      type: "SWIPE_MOVE",
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
    });
  };
  const onUp = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    sendBack({
      type: "SWIPE_UP",
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      event,
    });
  };
  const onCancel = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    sendBack({ type: "SWIPE_CANCEL", pointerId: event.pointerId });
  };
  view.addEventListener("pointermove", onMove);
  view.addEventListener("pointerup", onUp);
  view.addEventListener("pointercancel", onCancel);
  return () => {
    view.removeEventListener("pointermove", onMove);
    view.removeEventListener("pointerup", onUp);
    view.removeEventListener("pointercancel", onCancel);
  };
});

function hasHoldForToast(holds: ReadonlyMap<string, string>, toastId: string): boolean {
  for (const heldToastId of holds.values()) {
    if (heldToastId === toastId) return true;
  }
  return false;
}

function checkpointCountdowns(context: ToastMachineContext, now: number): ToastMachineContext {
  let changed = false;
  const next = new Map(context.countdowns);
  for (const [id, countdown] of next) {
    if (countdown.startedAt === undefined) continue;
    changed = true;
    next.set(id, {
      ...countdown,
      remaining: Math.max(0, countdown.remaining - (now - countdown.startedAt)),
      startedAt: undefined,
    });
  }
  return changed ? { ...context, countdowns: next, nextExpiry: null } : { ...context, nextExpiry: null };
}

function syncCountdowns(context: ToastMachineContext, now: number, running: boolean): ToastMachineContext {
  const base = checkpointCountdowns(context, now);
  const next = new Map(base.countdowns);

  for (const id of next.keys()) {
    if (!base.queuedIds.has(id)) next.delete(id);
  }

  let earliest: NextExpiry | null = null;
  for (const item of base.items) {
    if (item.leaving) continue;
    const { id, version, duration } = item.toast;
    let countdown = next.get(id);
    if (!countdown || countdown.version !== version) {
      countdown = { version, duration, remaining: duration, startedAt: undefined };
      next.set(id, countdown);
    }
    const canTick = running && !hasHoldForToast(base.holds, id) && Number.isFinite(countdown.remaining);
    if (canTick) {
      next.set(id, { ...countdown, startedAt: now });
      if (earliest === null || countdown.remaining < earliest.delay) {
        earliest = { id, delay: countdown.remaining };
      }
    }
  }

  return { ...base, countdowns: next, nextExpiry: earliest };
}

function reconcileItems(
  previous: readonly ToastItem[],
  queued: readonly ToastData[],
  maxVisible: number,
): readonly ToastItem[] {
  const visible = queued.slice(0, Math.max(0, maxVisible));
  const shownIds = new Set(visible.map((toast) => toast.id));
  const leaving = previous
    .filter((item) => !shownIds.has(item.toast.id))
    .map((item) => (item.leaving ? item : { ...item, leaving: true }));
  return [...visible.map((toast, index) => ({ toast, index, leaving: false })), ...leaving].sort(
    (a, b) => b.toast.order - a.toast.order,
  );
}

function withPauseReason(reasons: ReadonlySet<string>, reason: string): ReadonlySet<string> {
  if (reasons.has(reason)) return reasons;
  const next = new Set(reasons);
  next.add(reason);
  return next;
}

function withoutPauseReason(reasons: ReadonlySet<string>, reason: string): ReadonlySet<string> {
  if (!reasons.has(reason)) return reasons;
  const next = new Set(reasons);
  next.delete(reason);
  return next;
}

function resetCountdownForCanceledDismiss(
  countdowns: ReadonlyMap<string, ToastCountdown>,
  id: string,
  existing: ToastCountdown,
): Map<string, ToastCountdown> {
  const next = new Map(countdowns);
  next.set(id, { ...existing, remaining: existing.duration, startedAt: undefined });
  return next;
}

function nextTimerState<Prefix extends "" | ".">(context: ToastMachineContext, now: number, prefix: Prefix) {
  if (context.pauseReasons.size > 0) {
    return { target: `${prefix}paused` as const, context: syncCountdowns(context, now, false) };
  }
  const synced = syncCountdowns(context, now, true);
  return synced.nextExpiry
    ? { target: `${prefix}running` as const, reenter: true, context: synced }
    : { target: `${prefix}idle` as const, context: synced };
}

export const toastRegionMachine = setup({
  schemas: {
    input: types<ToastMachineInput>(),
    context: types<ToastMachineContext>(),
    events: {
      SYNC_QUEUE: types<{ readonly queued: readonly ToastData[]; readonly maxVisible: number }>(),
      EXIT_COMPLETE: types<{ readonly id: string }>(),
      PAUSE: types<{ readonly reason: ToastPauseReason }>(),
      RESUME: types<{ readonly reason: ToastPauseReason }>(),
      HOLD: types<{ readonly token: string; readonly toastId: string }>(),
      RELEASE: types<{ readonly token: string }>(),
      TOAST_EXPIRED: types<{ readonly id: string }>(),
      SWIPE_DOWN: types<{
        readonly toastId: string;
        readonly pointerId: number;
        readonly view: Window;
        readonly x: number;
        readonly y: number;
        readonly time: number;
        readonly directions: readonly SwipeDirection[];
      }>(),
      SWIPE_MOVE: types<{ readonly pointerId: number; readonly x: number; readonly y: number; readonly time: number }>(),
      SWIPE_UP: types<{ readonly pointerId: number; readonly x: number; readonly y: number; readonly event: PointerEvent }>(),
      SWIPE_CANCEL: types<{ readonly pointerId?: number | undefined }>(),
    },
  },
  actors: {
    timerTick: timerTickActor,
    trackPointer: trackPointerActor,
  },
  actions: {
    expireToast: ({ context }: { context: ToastMachineContext }, params: { readonly id: string }) => {
      context.input.onExpire(params.id);
    },
    notifySwipeStart: (
      { context }: { context: ToastMachineContext },
      params: { readonly toastId: string; readonly pointerId: number },
    ) => {
      context.input.onSwipeStart(params.toastId, params.pointerId);
    },
    notifySwipeMove: (
      { context }: { context: ToastMachineContext },
      params: { readonly toastId: string; readonly offset: { readonly x: number; readonly y: number } },
    ) => {
      context.input.onSwipeMove(params.toastId, params.offset);
    },
    notifySwipeEnd: ({ context }: { context: ToastMachineContext }, params: SwipeEndOutcome) => {
      context.input.onSwipeEnd(params);
    },
    notifySwipeCancel: ({ context }: { context: ToastMachineContext }, params: { readonly toastId: string }) => {
      context.input.onSwipeCancel(params.toastId);
    },
  },
}).createMachine({
  id: "toastRegion" as const,
  type: "parallel" as const,
  context: ({ input }) => ({
    input,
    items: [],
    queuedIds: new Set<string>(),
    countdowns: new Map<string, ToastCountdown>(),
    pauseReasons: new Set<string>(["detached"]),
    holds: new Map<string, string>(),
    nextExpiry: null,
    pendingSwipe: null,
    activeSwipe: null,
  }),
  on: {
    EXIT_COMPLETE: ({ context, event }) => ({
      context: {
        ...context,
        items: context.items.filter((item) => !(item.leaving && item.toast.id === event.id)),
      },
    }),
  },
  states: {
    timers: {
      initial: "paused",
      on: {
        SYNC_QUEUE: ({ context, event }) => {
          const items = reconcileItems(context.items, event.queued, event.maxVisible);
          const queuedIds = new Set(event.queued.map((toast) => toast.id));
          return nextTimerState({ ...context, items, queuedIds }, context.input.now(), ".");
        },
        PAUSE: ({ context, event }) =>
          nextTimerState(
            { ...context, pauseReasons: withPauseReason(context.pauseReasons, event.reason) },
            context.input.now(),
            ".",
          ),
        RESUME: ({ context, event }) =>
          nextTimerState(
            { ...context, pauseReasons: withoutPauseReason(context.pauseReasons, event.reason) },
            context.input.now(),
            ".",
          ),
        HOLD: ({ context, event }) => {
          const holds = new Map(context.holds);
          holds.set(event.token, event.toastId);
          return nextTimerState({ ...context, holds }, context.input.now(), ".");
        },
        RELEASE: ({ context, event }) => {
          if (!context.holds.has(event.token)) return {};
          const holds = new Map(context.holds);
          holds.delete(event.token);
          return nextTimerState({ ...context, holds }, context.input.now(), ".");
        },
      },
      states: {
        paused: {
          always: ({ context }) => {
            if (context.pauseReasons.size > 0) return undefined;
            const synced = syncCountdowns(context, context.input.now(), true);
            return synced.nextExpiry ? { target: "running", context: synced } : { target: "idle", context: synced };
          },
        },
        idle: {
          always: ({ context }) => {
            if (context.pauseReasons.size > 0) return { target: "paused" };
            const synced = syncCountdowns(context, context.input.now(), true);
            return synced.nextExpiry ? { target: "running", context: synced } : undefined;
          },
        },
        running: {
          invoke: {
            src: "timerTick",
            input: ({ context }) => context.nextExpiry ?? { id: "", delay: 0 },
          },
          always: ({ context }) => {
            if (context.pauseReasons.size > 0) {
              return { target: "paused", context: checkpointCountdowns(context, context.input.now()) };
            }
            if (!context.nextExpiry) return { target: "idle" };
            return undefined;
          },
          on: {
            TOAST_EXPIRED: (args, enq) => {
              const { context, event } = args;
              const now = context.input.now();
              const checkpointed = checkpointCountdowns(context, now);
              const existing = checkpointed.countdowns.get(event.id);
              if (!existing) return nextTimerState(checkpointed, now, "");
              const nextCountdowns = resetCountdownForCanceledDismiss(checkpointed.countdowns, event.id, existing);
              enq(args.actions.expireToast, args, { id: event.id });
              return nextTimerState({ ...checkpointed, countdowns: nextCountdowns }, now, "");
            },
          },
        },
      },
    },
    swipe: {
      initial: "idle",
      states: {
        idle: {
          on: {
            SWIPE_DOWN: ({ context, event }) => ({
              target: "active",
              context: {
                ...context,
                pendingSwipe: {
                  toastId: event.toastId,
                  pointerId: event.pointerId,
                  view: event.view,
                  startX: event.x,
                  startY: event.y,
                  startTime: event.time,
                  directions: event.directions,
                },
              },
            }),
          },
        },
        active: {
          initial: "pending",
          invoke: {
            src: "trackPointer",
            input: ({ context }) => ({
              view: context.pendingSwipe?.view ?? context.activeSwipe?.view ?? null,
              pointerId: context.pendingSwipe?.pointerId ?? context.activeSwipe?.pointerId ?? -1,
            }),
          },
          on: {
            SWIPE_DOWN: () => ({}),
          },
          states: {
            pending: {
              on: {
                SWIPE_MOVE: (args, enq) => {
                  const { context, event } = args;
                  const pending = context.pendingSwipe;
                  if (!pending || pending.pointerId !== event.pointerId) return {};
                  const dx = event.x - pending.startX;
                  const dy = event.y - pending.startY;
                  const picked = swipeAxis(dx, dy, pending.directions);
                  if (picked === undefined) return {};
                  if (picked === null) {
                    enq(args.actions.notifySwipeCancel, args, { toastId: pending.toastId });
                    return { target: "#toastRegion.swipe.idle", context: { ...context, pendingSwipe: null } };
                  }
                  const offset = swipeOffset(dx, dy, picked, pending.directions);
                  enq(args.actions.notifySwipeStart, args, { toastId: pending.toastId, pointerId: pending.pointerId });
                  enq(args.actions.notifySwipeMove, args, { toastId: pending.toastId, offset });
                  return {
                    target: "swiping",
                    context: {
                      ...context,
                      pauseReasons: withPauseReason(context.pauseReasons, "swipe"),
                      pendingSwipe: null,
                      activeSwipe: {
                        ...pending,
                        axis: picked,
                        offsetX: offset.x,
                        offsetY: offset.y,
                        samples: [
                          { x: pending.startX, y: pending.startY, time: pending.startTime },
                          { x: event.x, y: event.y, time: event.time },
                        ],
                      },
                    },
                  };
                },
                SWIPE_UP: ({ context, event }) => {
                  if (!context.pendingSwipe || context.pendingSwipe.pointerId !== event.pointerId) return {};
                  return { target: "#toastRegion.swipe.idle", context: { ...context, pendingSwipe: null } };
                },
                SWIPE_CANCEL: ({ context, event }) => {
                  if (!context.pendingSwipe) return {};
                  if (event.pointerId !== undefined && context.pendingSwipe.pointerId !== event.pointerId) return {};
                  return { target: "#toastRegion.swipe.idle", context: { ...context, pendingSwipe: null } };
                },
              },
            },
            swiping: {
              on: {
                SWIPE_MOVE: (args, enq) => {
                  const { context, event } = args;
                  const active = context.activeSwipe;
                  if (!active || active.pointerId !== event.pointerId) return {};
                  const offset = swipeOffset(
                    event.x - active.startX,
                    event.y - active.startY,
                    active.axis,
                    active.directions,
                  );
                  const prevSample = active.samples[active.samples.length - 1];
                  const nextSamples: readonly SwipeSample[] = prevSample
                    ? [prevSample, { x: event.x, y: event.y, time: event.time }]
                    : [{ x: event.x, y: event.y, time: event.time }];
                  enq(args.actions.notifySwipeMove, args, { toastId: active.toastId, offset });
                  return {
                    context: {
                      ...context,
                      activeSwipe: { ...active, offsetX: offset.x, offsetY: offset.y, samples: nextSamples },
                    },
                  };
                },
                SWIPE_UP: (args, enq) => {
                  const { context, event } = args;
                  const active = context.activeSwipe;
                  if (!active || active.pointerId !== event.pointerId) return {};
                  const [from, to] = active.samples;
                  const elapsed = from && to ? Math.max(1, to.time - from.time) : Infinity;
                  const dx = event.x - active.startX;
                  const dy = event.y - active.startY;
                  const direction = swipeOutcome({
                    x: active.axis === "x" ? dx : 0,
                    y: active.axis === "y" ? dy : 0,
                    velocityX: from && to ? (to.x - from.x) / elapsed : 0,
                    velocityY: from && to ? (to.y - from.y) / elapsed : 0,
                    directions: active.directions,
                  });
                  enq(args.actions.notifySwipeEnd, args, { toastId: active.toastId, direction, event: event.event });
                  return {
                    target: "#toastRegion.swipe.idle",
                    context: {
                      ...context,
                      pauseReasons: withoutPauseReason(context.pauseReasons, "swipe"),
                      activeSwipe: null,
                    },
                  };
                },
                SWIPE_CANCEL: (args, enq) => {
                  const { context, event } = args;
                  const active = context.activeSwipe;
                  if (!active) return {};
                  if (event.pointerId !== undefined && active.pointerId !== event.pointerId) return {};
                  enq(args.actions.notifySwipeCancel, args, { toastId: active.toastId });
                  return {
                    target: "#toastRegion.swipe.idle",
                    context: {
                      ...context,
                      pauseReasons: withoutPauseReason(context.pauseReasons, "swipe"),
                      activeSwipe: null,
                    },
                  };
                },
              },
            },
          },
        },
      },
    },
  },
});

export interface ToastButtonMachineInput {
  readonly onHold: (toastId: string) => void;
  readonly onRelease: () => void;
  readonly onComplete: (toastId: string, reason: "action" | "close-press", event?: Event) => void;
}

interface PendingButtonRun {
  readonly toastId: string;
  readonly dismiss: boolean;
  readonly reason: "action" | "close-press";
  readonly event?: Event | undefined;
  readonly promise: PromiseLike<unknown>;
}

interface ToastButtonContext {
  readonly input: ToastButtonMachineInput;
  readonly pendingRun: PendingButtonRun | null;
  readonly error: unknown;
}

interface AwaitButtonPromiseInput {
  readonly promise: PromiseLike<unknown>;
  readonly onHold: () => void;
  readonly onRelease: () => void;
}

const awaitButtonPromiseActor = createCallbackLogic<{ type: never }, AwaitButtonPromiseInput>(({ input, sendBack }) => {
  let active = true;
  input.onHold();
  void Promise.resolve(input.promise).then(
    () => {
      if (active) sendBack({ type: "SETTLED" });
    },
    (error: unknown) => {
      if (active) sendBack({ type: "FAILED", error });
    },
  );
  return () => {
    active = false;
    input.onRelease();
  };
});

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return typeof value === "object" && value !== null && "then" in value && typeof value.then === "function";
}

function handleButtonPress(
  context: ToastButtonContext,
  event: {
    readonly toastId: string;
    readonly handler: ((event?: Event) => unknown) | undefined;
    readonly dismiss: boolean;
    readonly reason: "action" | "close-press";
    readonly event?: Event | undefined;
  },
  complete: (params: {
    readonly toastId: string;
    readonly reason: "action" | "close-press";
    readonly event?: Event | undefined;
  }) => void,
) {
  if (!event.handler) {
    if (event.dismiss) complete({ toastId: event.toastId, reason: event.reason, event: event.event });
    return { target: "idle" as const, context: { ...context, error: undefined } };
  }
  let result: unknown;
  try {
    result = event.handler(event.event);
  } catch (caught) {
    return { target: "failed" as const, context: { ...context, error: caught } };
  }
  if (isPromiseLike(result)) {
    return {
      target: "pending" as const,
      context: {
        ...context,
        error: undefined,
        pendingRun: {
          toastId: event.toastId,
          dismiss: event.dismiss,
          reason: event.reason,
          event: event.event,
          promise: result,
        },
      },
    };
  }
  if (event.dismiss) complete({ toastId: event.toastId, reason: event.reason, event: event.event });
  return { target: "idle" as const, context: { ...context, error: undefined } };
}

export const toastButtonMachine = setup({
  schemas: {
    input: types<ToastButtonMachineInput>(),
    context: types<ToastButtonContext>(),
    events: {
      PRESS: types<{
        readonly toastId: string;
        readonly handler: ((event?: Event) => unknown) | undefined;
        readonly dismiss: boolean;
        readonly reason: "action" | "close-press";
        readonly event?: Event | undefined;
      }>(),
      SETTLED: types<{}>(),
      FAILED: types<{ readonly error: unknown }>(),
    },
  },
  actors: {
    awaitPromise: awaitButtonPromiseActor,
  },
  actions: {
    complete: (
      { context }: { context: ToastButtonContext },
      params: { readonly toastId: string; readonly reason: "action" | "close-press"; readonly event?: Event | undefined },
    ) => {
      context.input.onComplete(params.toastId, params.reason, params.event);
    },
  },
}).createMachine({
  id: "toastButton" as const,
  initial: "idle",
  context: ({ input }) => ({ input, pendingRun: null, error: undefined }),
  states: {
    idle: {
      on: {
        PRESS: (args, enq) =>
          handleButtonPress(args.context, args.event, (params) => enq(args.actions.complete, args, params)),
      },
    },
    pending: {
      invoke: {
        src: "awaitPromise",
        input: ({ context }) => ({
          promise: context.pendingRun?.promise ?? Promise.resolve(),
          onHold: () => {
            if (context.pendingRun) context.input.onHold(context.pendingRun.toastId);
          },
          onRelease: () => {
            context.input.onRelease();
          },
        }),
      },
      on: {
        PRESS: () => ({}),
        SETTLED: (args, enq) => {
          const run = args.context.pendingRun;
          if (run?.dismiss) {
            enq(args.actions.complete, args, { toastId: run.toastId, reason: run.reason, event: run.event });
          }
          return { target: "idle", context: { ...args.context, pendingRun: null, error: undefined } };
        },
        FAILED: ({ context, event }) => ({
          target: "failed",
          context: { ...context, pendingRun: null, error: event.error },
        }),
      },
    },
    failed: {
      on: {
        PRESS: (args, enq) =>
          handleButtonPress(args.context, args.event, (params) => enq(args.actions.complete, args, params)),
      },
    },
  },
});

/* Presence: keeps a closing element rendered while its CSS animations or transitions finish,
   setting `data-state="closed"` first so exit animations and transitions start before hiding or
   unmounting, and leaving immediately when there are none or `prefers-reduced-motion: reduce` is
   active.

   The animation tracking, clock-timeline and start-time filtering, and computed-duration fallback
   follow the design of ui-sdk's motion presence helpers (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/motion/presence.ts, commit c4d98a8). ui-sdk is Copyright 2026
   Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { computed, onBeforeUnmount, onMounted, toValue, watch, type MaybeRefOrGetter, type Ref } from "vue";
import { setup, types } from "xstate";

export type PresenceStatus = "closed" | "open" | "closing";
export type PresenceDataState = "open" | "closed";

export interface PresenceMachineInput {
  readonly initialOpen: boolean;
  readonly cancelExit: () => void;
  readonly onExitComplete: () => void;
}

interface PresenceMachineContext {
  readonly input: PresenceMachineInput;
  readonly initialOpen: boolean;
  readonly closingRun: number;
}

/**
 * Explicit state machine for open / closing / closed interleavings:
 * - Closing moves from `open` to `closing` so the element stays rendered while exit animations run.
 * - Reopening during `closing` cancels the in-flight exit and returns to `open` without unmounting.
 * - `EXIT_COMPLETE` is only accepted in `closing`, so a stale animation callback cannot close a
 *   reopened element.
 */
export const presenceMachine = setup({
  schemas: {
    input: types<PresenceMachineInput>(),
    context: types<PresenceMachineContext>(),
    events: {
      OPEN: types<{}>(),
      CLOSE: types<{}>(),
      EXIT_COMPLETE: types<{}>(),
    },
  },
  actions: {
    cancelExit: ({ context }: { context: PresenceMachineContext }) => context.input.cancelExit(),
    onExitComplete: ({ context }: { context: PresenceMachineContext }) => context.input.onExitComplete(),
  },
}).createMachine({
  id: "presence" as const,
  initial: "closed",
  context: ({ input }) => ({ input, initialOpen: input.initialOpen, closingRun: 0 }),
  states: {
    closed: {
      always: ({ context }) =>
        context.initialOpen ? { target: "open", context: { ...context, initialOpen: false } } : undefined,
      on: {
        OPEN: () => ({ target: "open" }),
        CLOSE: () => ({}),
        EXIT_COMPLETE: () => ({}),
      },
    },
    open: {
      on: {
        OPEN: () => ({}),
        CLOSE: ({ context }) => ({
          target: "closing",
          context: { ...context, closingRun: context.closingRun + 1 },
        }),
        EXIT_COMPLETE: () => ({}),
      },
    },
    closing: {
      on: {
        OPEN: (args, enq) => {
          enq(args.actions.cancelExit, args);
          return { target: "open" };
        },
        CLOSE: () => ({}),
        EXIT_COMPLETE: (args, enq) => {
          enq(args.actions.onExitComplete, args);
          return { target: "closed" };
        },
      },
    },
  },
});

const SAFETY_MARGIN_MS = 50;

/** Whether the user prefers reduced motion in the element's window (or the current window). */
export function prefersReducedMotion(element?: Element | null): boolean {
  const view = element?.ownerDocument?.defaultView ?? (typeof window === "undefined" ? null : window);
  return view?.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

function parseTimeListMs(value: string): number[] {
  return value.split(",").map((part) => {
    const trimmed = part.trim();
    const parsed = Number.parseFloat(trimmed) || 0;
    return trimmed.endsWith("ms") ? parsed : parsed * 1000;
  });
}

function computedStyleDurationMs(style: CSSStyleDeclaration): number {
  const combine = (durations: string, delays: string, iterations = "1"): number[] => {
    const durationList = parseTimeListMs(durations);
    const delayList = parseTimeListMs(delays);
    const iterationList = iterations.split(",").map((part) => {
      const trimmed = part.trim();
      return trimmed === "infinite" ? 1 : Number.parseFloat(trimmed) || 1;
    });
    return durationList.map(
      (duration, index) =>
        duration * (iterationList[index % iterationList.length] ?? 1) + (delayList[index % delayList.length] ?? 0),
    );
  };
  return Math.max(
    0,
    ...combine(style.transitionDuration, style.transitionDelay),
    ...combine(style.animationDuration, style.animationDelay, style.animationIterationCount),
  );
}

/** Longest computed transition or single animation iteration on `element` or its `::backdrop`, in ms. */
function longestComputedDurationMs(element: HTMLElement): number {
  const view = element.ownerDocument?.defaultView;
  if (!view) return 0;
  return Math.max(
    computedStyleDurationMs(view.getComputedStyle(element)),
    computedStyleDurationMs(view.getComputedStyle(element, "::backdrop")),
  );
}

/** Longest remaining time across active clock-based animations, in ms. */
function remainingDurationMs(animations: readonly Animation[]): number {
  let longest = 0;
  for (const animation of animations) {
    const timing = animation.effect?.getComputedTiming();
    const end = Number(timing?.endTime);
    if (!timing || !Number.isFinite(end)) continue;
    const local = Number(timing.localTime) || 0;
    longest = Math.max(longest, Math.max(0, end - local));
  }
  return longest;
}

/** Scroll-driven animations run on a scroller's timeline and have no end in clock time. */
function isClockTimeline(animation: Animation): boolean {
  return !animation.timeline || !("source" in animation.timeline);
}

function isPaused(animation: Animation): boolean {
  return animation.playState === "paused" || (animation.pending && Number(animation.currentTime) > 0);
}

/** Only animations that started as part of this close hold exit, not pre-existing spinners or loops. */
function startedOnExit(animation: Animation): boolean {
  if (animation.pending) return true;
  if (typeof animation.startTime !== "number") return true;
  const now = Number(animation.timeline?.currentTime ?? Infinity);
  return animation.startTime + 2 >= now;
}

function isExitAnimation(animation: Animation): boolean {
  if (animation.playState === "finished" || animation.playState === "idle") return false;
  return isClockTimeline(animation) && !isPaused(animation) && startedOnExit(animation);
}

/**
 * Waits for every exit animation or transition running on `element` (or its subtree) to settle,
 * then calls `onFinish`. Calls `onFinish` synchronously when there are no active exit animations
 * or when `prefers-reduced-motion: reduce` is active. Returns a cleanup that cancels waiting.
 */
export function waitForExitAnimations(element: HTMLElement, onFinish: () => void): () => void {
  if (prefersReducedMotion(element)) {
    onFinish();
    return () => {};
  }

  // Reading `getAnimations` flushes styles so transitions/keyframes keyed on `data-state="closed"` are visible now.
  const animations = element.getAnimations?.({ subtree: true }).filter(isExitAnimation) ?? [];
  if (animations.length === 0) {
    onFinish();
    return () => {};
  }

  let finished = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    onFinish();
  };

  const fallbackMs = Math.max(longestComputedDurationMs(element), remainingDurationMs(animations)) + SAFETY_MARGIN_MS;
  timer = setTimeout(finish, fallbackMs);
  void Promise.allSettled(animations.map((animation) => animation.finished)).then(finish);

  return () => {
    finished = true;
    clearTimeout(timer);
  };
}

export interface PresenceOptions {
  /** Whether the element is requested to be open. */
  readonly open: MaybeRefOrGetter<boolean>;
  /** The rendered element whose CSS animations or transitions hold presence while closing. */
  readonly element: MaybeRefOrGetter<HTMLElement | null>;
  /** Called once an exit completes (immediately if unanimated or reduced motion, otherwise after animations finish). */
  readonly onExitComplete?: () => void;
}

export interface Presence {
  /** Whether the element should remain rendered (`true` while open or animating out). */
  readonly present: Readonly<Ref<boolean>>;
  /** `data-state` attribute value: `"open"` while open, `"closed"` while closing or closed. */
  readonly state: Readonly<Ref<PresenceDataState>>;
  /** Exact lifecycle status: `"closed"`, `"open"`, or `"closing"`. */
  readonly status: Readonly<Ref<PresenceStatus>>;
}

/**
 * Keeps an element rendered after `open` becomes `false` until its CSS exit animations or
 * transitions finish. Sets `data-state="closed"` first so exit styles start, leaves immediately
 * when no exit animations run or when `prefers-reduced-motion: reduce` is active, and cancels an
 * in-flight exit cleanly if reopened mid-animation.
 */
export function usePresence(options: PresenceOptions): Presence {
  let stopExit: (() => void) | undefined;
  let mounted = false;

  function cancelExit(): void {
    stopExit?.();
    stopExit = undefined;
  }

  // Registered before `useActorRef` stops the actor on unmount so pending exit timers are cleared cleanly.
  onBeforeUnmount(cancelExit);

  const actor = useActorRef(presenceMachine, {
    input: {
      initialOpen: toValue(options.open),
      cancelExit,
      onExitComplete: () => {
        cancelExit();
        options.onExitComplete?.();
      },
    },
  });

  const status = useSelector(actor, (snapshot) => snapshot.value as PresenceStatus);
  const closingRun = useSelector(actor, (snapshot) => snapshot.context.closingRun);
  const present = computed(() => status.value !== "closed");
  const state = computed<PresenceDataState>(() => (status.value === "open" ? "open" : "closed"));

  // Registered after `useActorRef`, so `actor.start()` has already run when this hook executes.
  onMounted(() => {
    mounted = true;
    const isOpen = toValue(options.open);
    if (isOpen !== actor.getSnapshot().matches("open")) {
      actor.send({ type: isOpen ? "OPEN" : "CLOSE" });
    }
  });

  watch(
    () => toValue(options.open),
    (isOpen) => {
      if (!mounted) return;
      actor.send({ type: isOpen ? "OPEN" : "CLOSE" });
    },
    { flush: "sync" },
  );

  // Run after Vue patches `data-state="closed"` (and any template bindings) onto the DOM.
  watch(
    () => (status.value === "closing" ? closingRun.value : 0),
    (run) => {
      const el = toValue(options.element);
      if (run === 0) {
        if (status.value === "open" && el !== null && el.getAttribute("data-state") === "closed") {
          el.setAttribute("data-state", "open");
        }
        return;
      }

      cancelExit();
      if (el === null) {
        actor.send({ type: "EXIT_COMPLETE" });
        return;
      }

      if (el.getAttribute("data-state") !== "closed") {
        el.setAttribute("data-state", "closed");
      }

      let settled = false;
      const stop = waitForExitAnimations(el, () => {
        settled = true;
        stopExit = undefined;
        actor.send({ type: "EXIT_COMPLETE" });
      });
      if (!settled) stopExit = stop;
    },
    { flush: "post" },
  );

  return { present, state, status };
}

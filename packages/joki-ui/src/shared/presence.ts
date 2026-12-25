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
import { computed, onMounted, toValue, watch, type MaybeRefOrGetter, type Ref } from "vue";
import { createCallbackLogic, setup, types } from "xstate";

export type PresenceStatus = "closed" | "open" | "closing";
export type PresenceDataState = "open" | "closed";

interface PresenceMachineInput {
  readonly initialOpen: boolean;
  readonly getElement: () => HTMLElement | null;
  readonly onExitComplete: () => void;
  readonly closedDataState: string;
  readonly openDataState: string | null;
}

interface PresenceMachineContext {
  readonly input: PresenceMachineInput;
  readonly initialOpen: boolean;
}

const SAFETY_MARGIN_MS = 50;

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

function longestComputedDurationMs(element: HTMLElement): number {
  const view = element.ownerDocument?.defaultView;
  if (!view) return 0;
  return Math.max(
    computedStyleDurationMs(view.getComputedStyle(element)),
    computedStyleDurationMs(view.getComputedStyle(element, "::backdrop")),
  );
}

function remainingDurationMs(animations: readonly Animation[]): number {
  let longest = 0;
  for (const animation of animations) {
    const rate = animation.playbackRate;
    if (!Number.isFinite(rate) || rate === 0) continue;
    const timing = animation.effect?.getComputedTiming();
    const end = Number(timing?.endTime);
    if (!timing || !Number.isFinite(end)) continue;
    const local = Number(timing.localTime) || 0;
    const remaining = rate > 0 ? Math.max(0, end - local) / rate : Math.max(0, local) / -rate;
    longest = Math.max(longest, remaining);
  }
  return longest;
}

/** Scroll-driven animations run on a scroller's timeline and have no end in clock time. */
function isClockTimeline(animation: Animation): boolean {
  return !animation.timeline || !("source" in animation.timeline);
}

function isPaused(animation: Animation): boolean {
  return (
    animation.playState === "paused" ||
    animation.playbackRate === 0 ||
    (animation.pending && Number(animation.currentTime) > 0)
  );
}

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

const waitForExitActor = createCallbackLogic<
  { type: never },
  { readonly getElement: () => HTMLElement | null; readonly closedDataState: string }
>(({ input, sendBack }) => {
  let active = true;
  let stopExit: (() => void) | undefined;
  const stopWatch = watch(
    () => input.getElement(),
    (el) => {
      if (!active) return;
      if (el === null) {
        sendBack({ type: "EXIT_COMPLETE" });
        return;
      }
      if (el.getAttribute("data-state") !== input.closedDataState) {
        el.setAttribute("data-state", input.closedDataState);
      }
      stopExit = waitForExitAnimations(el, () => {
        if (active) sendBack({ type: "EXIT_COMPLETE" });
      });
    },
    { immediate: true, flush: "post", once: true },
  );
  return () => {
    active = false;
    stopWatch();
    stopExit?.();
  };
});

const presenceMachine = setup({
  schemas: {
    input: types<PresenceMachineInput>(),
    context: types<PresenceMachineContext>(),
    events: {
      OPEN: types<{}>(),
      CLOSE: types<{}>(),
      EXIT_COMPLETE: types<{}>(),
    },
  },
  actors: {
    waitForExit: waitForExitActor,
  },
  actions: {
    restoreOpenState: ({ context }: { context: PresenceMachineContext }) => {
      const openState = context.input.openDataState;
      if (openState === null) return;
      const el = context.input.getElement();
      if (el !== null && el.getAttribute("data-state") === context.input.closedDataState) {
        el.setAttribute("data-state", openState);
      }
    },
    onExitComplete: ({ context }: { context: PresenceMachineContext }) => context.input.onExitComplete(),
  },
}).createMachine({
  id: "presence" as const,
  initial: "closed",
  context: ({ input }) => ({ input, initialOpen: input.initialOpen }),
  states: {
    closed: {
      always: ({ context }) =>
        context.initialOpen ? { target: "open", context: { ...context, initialOpen: false } } : undefined,
      on: {
        OPEN: () => ({ target: "open" }),
      },
    },
    open: {
      entry: (args, enq) => {
        enq(args.actions.restoreOpenState, args);
      },
      on: {
        CLOSE: () => ({ target: "closing" }),
      },
    },
    closing: {
      invoke: {
        src: "waitForExit",
        input: ({ context }) => ({
          getElement: context.input.getElement,
          closedDataState: context.input.closedDataState,
        }),
      },
      on: {
        OPEN: () => ({ target: "open" }),
        EXIT_COMPLETE: (args, enq) => {
          enq(args.actions.onExitComplete, args);
          return { target: "closed" };
        },
      },
    },
  },
});

export interface PresenceOptions {
  readonly open: MaybeRefOrGetter<boolean>;
  readonly element: MaybeRefOrGetter<HTMLElement | null>;
  readonly onExitComplete?: () => void;
  readonly closedDataState?: string | undefined;
  readonly openDataState?: string | null | undefined;
}

export interface Presence {
  readonly present: Readonly<Ref<boolean>>;
  readonly state: Readonly<Ref<PresenceDataState>>;
  readonly status: Readonly<Ref<PresenceStatus>>;
}

export function usePresence(options: PresenceOptions): Presence {
  let mounted = false;

  const actor = useActorRef(presenceMachine, {
    input: {
      initialOpen: toValue(options.open),
      getElement: () => toValue(options.element),
      onExitComplete: () => {
        options.onExitComplete?.();
      },
      closedDataState: options.closedDataState ?? "closed",
      openDataState: options.openDataState === undefined ? "open" : options.openDataState,
    },
  });

  const status = useSelector(actor, (snapshot) => snapshot.value as PresenceStatus);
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

  return { present, state, status };
}

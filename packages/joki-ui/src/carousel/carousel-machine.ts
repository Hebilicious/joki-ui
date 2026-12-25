/* XState v6 state machine for JokiCarousel playback (autoplay timer, pause causes, remaining-time
   preservation, reduced-motion, disable suspension) and scroll/drag interaction phases.

   Behavioral design follows ui-sdk's carousel and autoplay modules (https://github.com/vercel-labs/ui,
   packages/core/src/components/carousel/carousel-autoplay.ts and carousel-api.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { setup, types, type SnapshotFrom } from "xstate";

export type CarouselOrientation = "horizontal" | "vertical";

export type CarouselPageChangeReason =
  | "previous-press"
  | "next-press"
  | "item-press"
  | "list-navigation"
  | "swipe"
  | "scroll"
  | "timeout"
  | "content-resize"
  | "imperative";

export type CarouselPlayingChangeReason =
  | "toggle-press"
  | "focus-in"
  | "previous-press"
  | "next-press"
  | "item-press"
  | "list-navigation"
  | "swipe"
  | "scroll"
  | "imperative";

export interface CarouselPageChangeDetails {
  readonly reason: CarouselPageChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface CarouselPlayingChangeDetails {
  readonly reason: CarouselPlayingChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export type CarouselPauseCause = "hover" | "hidden" | "offscreen" | "touch" | "drag";

export type CarouselPlaybackState = "idle" | "playing" | "paused";

export interface CarouselMachineInput {
  readonly initialPage: number;
  readonly initialPlaying: boolean;
  readonly initialInterval: number;
  readonly now?: () => number;
  readonly onTick?: () => void;
}

export interface CarouselMachineContext {
  readonly input: CarouselMachineInput;
  readonly page: number;
  readonly interval: number;
  readonly remainingMs: number;
  readonly armedAt: number | null;
  readonly pauseCauses: readonly CarouselPauseCause[];
  readonly heldHeading: 1 | -1 | undefined;
}

export function normalizePage(page: number | undefined): number {
  return typeof page === "number" && Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
}

export function normalizeInterval(interval: number | undefined): number {
  return typeof interval === "number" && Number.isFinite(interval) && interval > 0 ? interval : 5000;
}

function nowOf(context: CarouselMachineContext): number {
  return context.input.now ? context.input.now() : performance.now();
}

function addPauseCause(
  causes: readonly CarouselPauseCause[],
  cause: CarouselPauseCause,
): readonly CarouselPauseCause[] {
  return causes.includes(cause) ? causes : [...causes, cause];
}

function removePauseCause(
  causes: readonly CarouselPauseCause[],
  cause: CarouselPauseCause,
): readonly CarouselPauseCause[] {
  return causes.includes(cause) ? causes.filter((item) => item !== cause) : causes;
}

function clearTransientCauses(causes: readonly CarouselPauseCause[]): readonly CarouselPauseCause[] {
  return causes.filter((cause) => cause !== "touch" && cause !== "drag");
}

function remainingAfterElapsed(context: CarouselMachineContext): number {
  if (context.armedAt === null) return context.remainingMs;
  return Math.max(0, context.remainingMs - Math.max(0, nowOf(context) - context.armedAt));
}

function enterTicking<Target extends string>(
  context: CarouselMachineContext,
  remainingMs: number,
  target: Target,
  reenter = false,
) {
  return {
    target,
    ...(reenter ? { reenter: true as const } : {}),
    context: {
      ...context,
      remainingMs,
      armedAt: nowOf(context),
    },
  };
}

export const carouselMachine = setup({
  schemas: {
    input: types<CarouselMachineInput>(),
    context: types<CarouselMachineContext>(),
    events: {
      MOUNT: types<{
        readonly disabled: boolean;
        readonly reducedMotion: boolean;
        readonly controlledPlaying: boolean;
      }>(),
      SET_PAGE: types<{ readonly page: number }>(),
      SET_PLAYING: types<{ readonly playing: boolean }>(),
      SET_DISABLED: types<{ readonly disabled: boolean }>(),
      SET_INTERVAL: types<{ readonly interval: number }>(),
      SET_PAUSE: types<{ readonly cause: CarouselPauseCause; readonly active: boolean }>(),
      DRAG_START: types<{}>(),
      DRAG_END: types<{}>(),
      SPRING_START: types<{}>(),
      SETTLED: types<{}>(),
      HOLD_FOLLOW: types<{ readonly heading?: 1 | -1 | undefined }>(),
      CONSUME_HOLD: types<{}>(),
    },
  },
  delays: {
    tickDelay: ({ context }) => Math.max(0, context.remainingMs),
  },
  actions: {
    notifyTick: ({ context }: { context: CarouselMachineContext }) => {
      context.input.onTick?.();
    },
  },
}).createMachine({
  id: "jokiCarousel" as const,
  type: "parallel",
  context: ({ input }) => {
    const interval = normalizeInterval(input.initialInterval);
    return {
      input,
      page: normalizePage(input.initialPage),
      interval,
      remainingMs: interval,
      armedAt: null,
      pauseCauses: [],
      heldHeading: undefined,
    };
  },
  states: {
    playback: {
      initial: "premount",
      on: {
        SET_PAGE: ({ context, event }) => {
          const nextPage = normalizePage(event.page);
          return nextPage === context.page
            ? {}
            : { context: { ...context, page: nextPage, remainingMs: context.interval } };
        },
        SET_INTERVAL: ({ context, event }) => {
          const interval = normalizeInterval(event.interval);
          return interval === context.interval
            ? {}
            : { context: { ...context, interval, remainingMs: interval } };
        },
        SET_PAUSE: ({ context, event }) => {
          const pauseCauses = event.active
            ? addPauseCause(context.pauseCauses, event.cause)
            : removePauseCause(context.pauseCauses, event.cause);
          return pauseCauses === context.pauseCauses ? {} : { context: { ...context, pauseCauses } };
        },
      },
      states: {
        premount: {
          initial: "choosing",
          states: {
            choosing: {
              always: ({ context }) =>
                context.input.initialPlaying ? { target: "playing" } : { target: "stopped" },
            },
            stopped: {
              on: {
                SET_PLAYING: ({ event }) => (event.playing ? { target: "playing" } : {}),
                MOUNT: ({ event }) =>
                  event.disabled ? { target: "#jokiCarousel.playback.disabled.stopped" } : { target: "#jokiCarousel.playback.enabled.stopped" },
              },
            },
            playing: {
              on: {
                SET_PLAYING: ({ event }) => (!event.playing ? { target: "stopped" } : {}),
                MOUNT: ({ context, event }) => {
                  if (event.reducedMotion && !event.controlledPlaying) {
                    return event.disabled
                      ? { target: "#jokiCarousel.playback.disabled.stopped" }
                      : { target: "#jokiCarousel.playback.enabled.stopped" };
                  }
                  if (event.disabled) {
                    return {
                      target: "#jokiCarousel.playback.disabled.playing",
                      context: { ...context, pauseCauses: clearTransientCauses(context.pauseCauses) },
                    };
                  }
                  if (context.pauseCauses.length > 0) {
                    return {
                      target: "#jokiCarousel.playback.enabled.playing.paused",
                      context: { ...context, remainingMs: context.interval, armedAt: null },
                    };
                  }
                  return {
                    target: "#jokiCarousel.playback.enabled.playing.ticking",
                    context: {
                      ...context,
                      remainingMs: context.interval,
                      armedAt: nowOf(context),
                    },
                  };
                },
              },
            },
          },
        },

        disabled: {
          initial: "stopped",
          states: {
            stopped: {
              on: {
                SET_PLAYING: ({ event }) => (event.playing ? { target: "playing" } : {}),
                SET_DISABLED: ({ event }) =>
                  !event.disabled ? { target: "#jokiCarousel.playback.enabled.stopped" } : {},
              },
            },
            playing: {
              on: {
                SET_PLAYING: ({ event }) => (!event.playing ? { target: "stopped" } : {}),
                SET_DISABLED: ({ context, event }) => {
                  if (event.disabled) return {};
                  if (context.pauseCauses.length > 0) {
                    return {
                      target: "#jokiCarousel.playback.enabled.playing.paused",
                      context: { ...context, remainingMs: context.interval, armedAt: null },
                    };
                  }
                  return {
                    target: "#jokiCarousel.playback.enabled.playing.ticking",
                    context: {
                      ...context,
                      remainingMs: context.interval,
                      armedAt: nowOf(context),
                    },
                  };
                },
              },
            },
          },
        },

        enabled: {
          initial: "stopped",
          states: {
            stopped: {
              on: {
                SET_DISABLED: ({ context, event }) =>
                  event.disabled
                    ? {
                        target: "#jokiCarousel.playback.disabled.stopped",
                        context: { ...context, pauseCauses: clearTransientCauses(context.pauseCauses) },
                      }
                    : {},
                SET_PLAYING: ({ context, event }) => {
                  if (!event.playing) return {};
                  if (context.pauseCauses.length > 0) {
                    return {
                      target: "playing.paused",
                      context: { ...context, remainingMs: context.interval, armedAt: null },
                    };
                  }
                  return enterTicking(context, context.interval, "playing.ticking");
                },
              },
            },

            playing: {
              initial: "ticking",
              on: {
                SET_PLAYING: ({ context, event }) =>
                  !event.playing
                    ? {
                        target: "stopped",
                        context: { ...context, remainingMs: context.interval, armedAt: null },
                      }
                    : {},
                SET_DISABLED: ({ context, event }) =>
                  event.disabled
                    ? {
                        target: "#jokiCarousel.playback.disabled.playing",
                        context: {
                          ...context,
                          pauseCauses: clearTransientCauses(context.pauseCauses),
                          remainingMs: context.interval,
                          armedAt: null,
                        },
                      }
                    : {},
              },
              states: {
                ticking: {
                  after: {
                    tickDelay: (args, enq) => {
                      enq(args.actions.notifyTick, args);
                      return enterTicking(args.context, args.context.interval, "ticking", true);
                    },
                  },
                  on: {
                    SET_PAGE: ({ context, event }) => {
                      const nextPage = normalizePage(event.page);
                      if (nextPage === context.page) return {};
                      return enterTicking(
                        { ...context, page: nextPage },
                        context.interval,
                        "ticking",
                        true,
                      );
                    },
                    SET_INTERVAL: ({ context, event }) => {
                      const interval = normalizeInterval(event.interval);
                      if (interval === context.interval) return {};
                      return enterTicking({ ...context, interval }, interval, "ticking", true);
                    },
                    SET_PAUSE: ({ context, event }) => {
                      if (!event.active) {
                        const pauseCauses = removePauseCause(context.pauseCauses, event.cause);
                        return pauseCauses === context.pauseCauses
                          ? {}
                          : { context: { ...context, pauseCauses } };
                      }
                      const pauseCauses = addPauseCause(context.pauseCauses, event.cause);
                      return {
                        target: "paused",
                        context: {
                          ...context,
                          pauseCauses,
                          remainingMs: remainingAfterElapsed(context),
                          armedAt: null,
                        },
                      };
                    },
                  },
                },

                paused: {
                  on: {
                    SET_PAUSE: ({ context, event }) => {
                      const pauseCauses = event.active
                        ? addPauseCause(context.pauseCauses, event.cause)
                        : removePauseCause(context.pauseCauses, event.cause);
                      if (pauseCauses.length === 0) {
                        return enterTicking({ ...context, pauseCauses }, context.remainingMs, "ticking");
                      }
                      return pauseCauses === context.pauseCauses
                        ? {}
                        : { context: { ...context, pauseCauses } };
                    },
                  },
                },
              },
            },
          },
        },
      },
    },

    interaction: {
      initial: "idle",
      on: {
        SET_DISABLED: ({ event }) => (event.disabled ? { target: ".idle" } : {}),
      },
      states: {
        idle: {
          on: {
            DRAG_START: () => ({ target: "dragging" }),
            DRAG_END: () => ({}),
            SPRING_START: () => ({ target: "settling.running" }),
            SETTLED: () => ({}),
          },
        },
        dragging: {
          on: {
            DRAG_END: () => ({ target: "idle" }),
            SPRING_START: () => ({ target: "settling.running" }),
          },
        },
        settling: {
          initial: "running",
          on: {
            DRAG_START: () => ({ target: "dragging" }),
            SETTLED: () => ({ target: "idle" }),
          },
          states: {
            running: {
              on: {
                HOLD_FOLLOW: ({ context, event }) => ({
                  target: "holding",
                  context: { ...context, heldHeading: event.heading },
                }),
              },
            },
            holding: {
              on: {
                HOLD_FOLLOW: ({ context, event }) => ({
                  context: { ...context, heldHeading: event.heading },
                }),
                CONSUME_HOLD: ({ context }) => ({
                  target: "running",
                  context: { ...context, heldHeading: undefined },
                }),
              },
            },
          },
        },
      },
    },
  },
});

export type CarouselSnapshot = SnapshotFrom<typeof carouselMachine>;

export function isCarouselPlaying(snapshot: CarouselSnapshot): boolean {
  return (
    snapshot.matches({ playback: { premount: "playing" } }) ||
    snapshot.matches({ playback: { disabled: "playing" } }) ||
    snapshot.matches({ playback: { enabled: "playing" } })
  );
}

export function isCarouselPaused(snapshot: CarouselSnapshot): boolean {
  return snapshot.matches({ playback: { enabled: { playing: "paused" } } });
}

export function readCarouselPlaybackState(snapshot: CarouselSnapshot): CarouselPlaybackState {
  if (isCarouselPaused(snapshot)) return "paused";
  if (isCarouselPlaying(snapshot)) return "playing";
  return "idle";
}

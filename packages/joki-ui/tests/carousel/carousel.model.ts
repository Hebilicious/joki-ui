import { setup, types } from "xstate";

export const MODEL_SLIDE_COUNT = 4;

export interface CarouselModelContext {
  readonly page: number;
  readonly loop: boolean;
  readonly playing: boolean;
  readonly hovered: boolean;
  readonly disabled: boolean;
}

function nextPageFor(page: number, delta: 1 | -1, loop: boolean): number {
  const candidate = page + delta;
  if (candidate >= 1 && candidate <= MODEL_SLIDE_COUNT) return candidate;
  if (!loop) return page;
  return candidate < 1 ? MODEL_SLIDE_COUNT : 1;
}

function navigateTo(context: CarouselModelContext, target: number) {
  if (context.disabled) return {};
  const clamped = Math.min(Math.max(1, target), MODEL_SLIDE_COUNT);
  if (clamped === context.page) return {};
  return {
    target: ".idle" as const,
    context: {
      ...context,
      page: clamped,
      playing: false,
    },
  };
}

export const carouselModel = setup({
  schemas: {
    context: types<CarouselModelContext>(),
    events: {
      NEXT: types<{}>(),
      PREVIOUS: types<{}>(),
      SELECT_INDICATOR: types<{ readonly page: number }>(),
      KEY_NEXT: types<{}>(),
      KEY_PREV: types<{}>(),
      TOGGLE_PLAY: types<{}>(),
      HOVER_ENTER: types<{}>(),
      HOVER_LEAVE: types<{}>(),
      FOCUS_IN_KEYBOARD: types<{}>(),
      TICK: types<{}>(),
      TOGGLE_LOOP: types<{}>(),
      TOGGLE_DISABLED: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiCarouselWidget" as const,
  initial: "idle",
  context: {
    page: 1,
    loop: false,
    playing: false,
    hovered: false,
    disabled: false,
  },
  on: {
    TOGGLE_LOOP: ({ context }) => ({
      context: { ...context, loop: !context.loop },
    }),
    HOVER_ENTER: ({ context }) => {
      const next = { ...context, hovered: true };
      if (!context.disabled && context.playing) {
        return { target: ".paused", context: next };
      }
      return { context: next };
    },
    HOVER_LEAVE: ({ context }) => {
      const next = { ...context, hovered: false };
      if (!context.disabled && context.playing) {
        return { target: ".playing", context: next };
      }
      return { context: next };
    },
    TOGGLE_DISABLED: ({ context }) => {
      const disabled = !context.disabled;
      const next = { ...context, disabled };
      if (disabled) {
        return { target: ".disabled", context: next };
      }
      if (!next.playing) {
        return { target: ".idle", context: next };
      }
      return {
        target: next.hovered ? ".paused" : ".playing",
        context: next,
      };
    },
    NEXT: ({ context }) => navigateTo(context, nextPageFor(context.page, 1, context.loop)),
    PREVIOUS: ({ context }) => navigateTo(context, nextPageFor(context.page, -1, context.loop)),
    SELECT_INDICATOR: ({ context, event }) => navigateTo(context, event.page),
    KEY_NEXT: ({ context }) => navigateTo(context, nextPageFor(context.page, 1, context.loop)),
    KEY_PREV: ({ context }) => navigateTo(context, nextPageFor(context.page, -1, context.loop)),
    FOCUS_IN_KEYBOARD: ({ context }) => {
      if (context.disabled || !context.playing) return {};
      return { target: ".idle", context: { ...context, playing: false } };
    },
    TOGGLE_PLAY: ({ context }) => {
      if (context.disabled) return {};
      const playing = !context.playing;
      if (!playing) {
        return { target: ".idle", context: { ...context, playing: false } };
      }
      return {
        target: context.hovered ? ".paused" : ".playing",
        context: { ...context, playing: true },
      };
    },
    TICK: ({ context }) => {
      if (context.disabled || !context.playing || context.hovered) return {};
      return {
        context: {
          ...context,
          page: nextPageFor(context.page, 1, true),
        },
      };
    },
  },
  states: {
    idle: {},
    playing: {},
    paused: {},
    disabled: {},
  },
});

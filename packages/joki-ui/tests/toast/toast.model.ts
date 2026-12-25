import { setup, types } from "xstate";

export interface ToastModelContext {
  readonly remainingByToast: readonly number[];
  readonly hovered: boolean;
  readonly focused: boolean;
  readonly hidden: boolean;
}

const DURATION_MS = 1000;
const HALF_MS = 500;

function isPaused(context: ToastModelContext): boolean {
  return context.hovered || context.focused || context.hidden;
}

function advanceTime(context: ToastModelContext, deltaMs: number): ToastModelContext {
  if (context.remainingByToast.length === 0 || isPaused(context)) return context;
  const remainingByToast = context.remainingByToast
    .map((remaining) => remaining - deltaMs)
    .filter((remaining) => remaining > 0);
  return {
    ...context,
    remainingByToast,
    focused: remainingByToast.length > 0 ? context.focused : false,
  };
}

function dismissFront(context: ToastModelContext): ToastModelContext {
  const remainingByToast = context.remainingByToast.slice(1);
  return {
    ...context,
    remainingByToast,
    focused: remainingByToast.length > 0 ? context.focused : false,
  };
}

export const toastModel = setup({
  schemas: {
    context: types<ToastModelContext>(),
    events: {
      ADD_TOAST: types<{}>(),
      HOVER_ENTER: types<{}>(),
      HOVER_LEAVE: types<{}>(),
      F6: types<{}>(),
      ESCAPE: types<{}>(),
      HIDE_PAGE: types<{}>(),
      SHOW_PAGE: types<{}>(),
      SWIPE_DISMISS: types<{}>(),
      ADVANCE_HALF: types<{}>(),
      ADVANCE_FULL: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiToastWidget" as const,
  initial: "empty",
  context: {
    remainingByToast: [],
    hovered: false,
    focused: false,
    hidden: false,
  },
  on: {
    HOVER_ENTER: ({ context }) => ({ context: { ...context, hovered: true } }),
    HOVER_LEAVE: ({ context }) => ({ context: { ...context, hovered: false } }),
    HIDE_PAGE: ({ context }) => ({ context: { ...context, hidden: true } }),
    SHOW_PAGE: ({ context }) => ({ context: { ...context, hidden: false } }),
  },
  states: {
    empty: {
      on: {
        ADD_TOAST: ({ context }) => ({
          target: "showing",
          context: { ...context, remainingByToast: [DURATION_MS] },
        }),
        F6: () => undefined,
        ESCAPE: () => undefined,
        SWIPE_DISMISS: () => undefined,
        ADVANCE_HALF: () => undefined,
        ADVANCE_FULL: () => undefined,
      },
    },
    showing: {
      on: {
        ADD_TOAST: ({ context }) =>
          context.remainingByToast.length < 2
            ? { context: { ...context, remainingByToast: [DURATION_MS, ...context.remainingByToast] } }
            : undefined,
        F6: ({ context }) => ({
          context: { ...context, focused: !context.focused },
        }),
        ESCAPE: ({ context }) => {
          if (!context.focused) return undefined;
          const next = dismissFront(context);
          return next.remainingByToast.length === 0 ? { target: "empty", context: next } : { context: next };
        },
        SWIPE_DISMISS: ({ context }) => {
          const next = dismissFront(context);
          return next.remainingByToast.length === 0 ? { target: "empty", context: next } : { context: next };
        },
        ADVANCE_HALF: ({ context }) => {
          const next = advanceTime(context, HALF_MS);
          return next.remainingByToast.length === 0 ? { target: "empty", context: next } : { context: next };
        },
        ADVANCE_FULL: ({ context }) => {
          const next = advanceTime(context, DURATION_MS);
          return next.remainingByToast.length === 0 ? { target: "empty", context: next } : { context: next };
        },
      },
    },
  },
});

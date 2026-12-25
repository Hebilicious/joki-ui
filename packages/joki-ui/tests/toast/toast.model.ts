import { setup, types } from "xstate";

export interface ModelToast {
  readonly id: number;
  readonly remainingMs: number;
}

export interface ToastModelContext {
  readonly nextId: number;
  readonly toasts: readonly ModelToast[];
  readonly hovered: boolean;
  readonly focusedId: number | null;
  readonly hidden: boolean;
}

const DURATION_MS = 1000;
const HALF_MS = 500;

function isPaused(context: ToastModelContext): boolean {
  return context.hovered || context.focusedId !== null || context.hidden;
}

function dismissById(context: ToastModelContext, targetId: number): ToastModelContext {
  const index = context.toasts.findIndex((entry) => entry.id === targetId);
  if (index === -1) return context;
  const toasts = context.toasts.filter((entry) => entry.id !== targetId);
  let focusedId = context.focusedId;
  if (focusedId === targetId) {
    focusedId = toasts.length === 0 ? null : (toasts[Math.min(index, toasts.length - 1)]?.id ?? null);
  }
  return { ...context, toasts, focusedId };
}

function advanceTime(context: ToastModelContext, deltaMs: number): ToastModelContext {
  if (context.toasts.length === 0 || isPaused(context)) return context;
  const toasts = context.toasts
    .map((entry) => ({ ...entry, remainingMs: entry.remainingMs - deltaMs }))
    .filter((entry) => entry.remainingMs > 0);
  const focusedId =
    context.focusedId !== null && toasts.some((entry) => entry.id === context.focusedId) ? context.focusedId : null;
  return { ...context, toasts, focusedId };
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
    nextId: 0,
    toasts: [],
    hovered: false,
    focusedId: null,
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
        ADD_TOAST: ({ context }) => {
          const id = context.nextId + 1;
          return {
            target: "showing",
            context: { ...context, nextId: id, toasts: [{ id, remainingMs: DURATION_MS }] },
          };
        },
        F6: () => undefined,
        ESCAPE: () => undefined,
        SWIPE_DISMISS: () => undefined,
        ADVANCE_HALF: () => undefined,
        ADVANCE_FULL: () => undefined,
      },
    },
    showing: {
      on: {
        ADD_TOAST: ({ context }) => {
          if (context.toasts.length >= 2) return undefined;
          const id = context.nextId + 1;
          return {
            context: { ...context, nextId: id, toasts: [{ id, remainingMs: DURATION_MS }, ...context.toasts] },
          };
        },
        F6: ({ context }) => ({
          context: {
            ...context,
            focusedId: context.focusedId !== null ? null : (context.toasts[0]?.id ?? null),
          },
        }),
        ESCAPE: ({ context }) => {
          if (context.focusedId === null) return undefined;
          const next = dismissById(context, context.focusedId);
          return next.toasts.length === 0 ? { target: "empty", context: next } : { context: next };
        },
        SWIPE_DISMISS: ({ context }) => {
          const front = context.toasts[0];
          if (!front) return undefined;
          const next = dismissById(context, front.id);
          return next.toasts.length === 0 ? { target: "empty", context: next } : { context: next };
        },
        ADVANCE_HALF: ({ context }) => {
          const next = advanceTime(context, HALF_MS);
          return next.toasts.length === 0 ? { target: "empty", context: next } : { context: next };
        },
        ADVANCE_FULL: ({ context }) => {
          const next = advanceTime(context, DURATION_MS);
          return next.toasts.length === 0 ? { target: "empty", context: next } : { context: next };
        },
      },
    },
  },
});

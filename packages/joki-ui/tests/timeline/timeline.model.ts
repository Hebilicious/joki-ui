import { setup, types } from "xstate";

export const INITIAL_KEYS = ["placed", "packed", "shipped", "delivered"] as const;
export type TimelineItemKey = "confirmed" | (typeof INITIAL_KEYS)[number];

export interface TimelineModelContext {
  readonly order: readonly TimelineItemKey[];
  readonly current: TimelineItemKey | null;
  readonly feed: boolean;
  readonly focused: TimelineItemKey | null;
  readonly remembered: TimelineItemKey | null;
}

function stepRoving(
  order: readonly TimelineItemKey[],
  current: TimelineItemKey,
  step: 1 | -1,
): TimelineItemKey {
  const index = order.indexOf(current);
  return order[(index + step + order.length) % order.length]!;
}

function stepPage(
  order: readonly TimelineItemKey[],
  current: TimelineItemKey,
  step: 1 | -1,
): TimelineItemKey {
  const index = order.indexOf(current);
  return order[index + step] ?? current;
}

function focusItem(context: TimelineModelContext, target: TimelineItemKey) {
  return {
    context: {
      ...context,
      focused: target,
      remembered: target,
    },
  };
}

export const timelineModel = setup({
  schemas: {
    context: types<TimelineModelContext>(),
    events: {
      FOCUS_ITEM: types<{ item: TimelineItemKey }>(),
      PROGRAMMATIC_FOCUS: types<{ item: TimelineItemKey }>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      PAGE_DOWN: types<{}>(),
      PAGE_UP: types<{}>(),
      PREPEND_CONFIRMED: types<{}>(),
      REVERSE: types<{}>(),
      ADVANCE_CURRENT: types<{}>(),
      SET_FEED: types<{ feed: boolean }>(),
      LEAVE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiTimelineWidget" as const,
  initial: "outside",
  context: {
    order: [...INITIAL_KEYS],
    current: "shipped",
    feed: false,
    focused: null,
    remembered: null,
  },
  on: {
    PREPEND_CONFIRMED: ({ context }) => ({
      context: context.order.includes("confirmed")
        ? context
        : { ...context, order: ["confirmed", ...context.order] },
    }),
    ADVANCE_CURRENT: ({ context }) => {
      const idx = context.current === null ? -1 : context.order.indexOf(context.current);
      const next = idx === -1 ? context.order[0] ?? null : context.order[idx + 1] ?? null;
      return { context: { ...context, current: next } };
    },
    SET_FEED: ({ context, event }) => ({
      context: { ...context, feed: event.feed },
    }),
  },
  states: {
    outside: {
      on: {
        REVERSE: ({ context }) => ({
          context: { ...context, order: [...context.order].reverse() },
        }),
        FOCUS_ITEM: ({ context, event }) => {
          if (!context.order.includes(event.item)) return {};
          return {
            target: "focused",
            context: { ...context, focused: event.item, remembered: event.item },
          };
        },
        PROGRAMMATIC_FOCUS: ({ context, event }) => {
          if (!context.order.includes(event.item)) return {};
          return {
            target: "focused",
            context: { ...context, focused: event.item, remembered: event.item },
          };
        },
      },
    },
    focused: {
      on: {
        FOCUS_ITEM: ({ context, event }) =>
          context.order.includes(event.item) ? focusItem(context, event.item) : {},
        PROGRAMMATIC_FOCUS: ({ context, event }) =>
          context.order.includes(event.item) ? focusItem(context, event.item) : {},
        ARROW_DOWN: ({ context }) =>
          focusItem(context, stepRoving(context.order, context.focused!, 1)),
        ARROW_UP: ({ context }) =>
          focusItem(context, stepRoving(context.order, context.focused!, -1)),
        HOME: ({ context }) => focusItem(context, context.order[0]!),
        END: ({ context }) => focusItem(context, context.order[context.order.length - 1]!),
        PAGE_DOWN: ({ context }) =>
          context.feed
            ? focusItem(context, stepPage(context.order, context.focused!, 1))
            : {},
        PAGE_UP: ({ context }) =>
          context.feed
            ? focusItem(context, stepPage(context.order, context.focused!, -1))
            : {},
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...context, focused: null },
        }),
      },
    },
  },
});

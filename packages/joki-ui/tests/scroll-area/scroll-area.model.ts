import { setup, types } from "xstate";
import type { ScrollAreaType } from "../../src/index.js";

export type ModelAxisState = "hidden" | "visible" | "hiding";

export interface ScrollAreaModelContext {
  readonly type: ScrollAreaType;
  readonly hovering: boolean;
  readonly scrollingX: boolean;
  readonly scrollingY: boolean;
  readonly dragging: "x" | "y" | null;
  readonly visX: ModelAxisState;
  readonly visY: ModelAxisState;
}

function nextVis(
  current: ModelAxisState,
  type: ScrollAreaType,
  hovering: boolean,
  scrolling: boolean,
  dragging: boolean,
): ModelAxisState {
  const shown =
    type === "always" ||
    type === "auto" ||
    scrolling ||
    dragging ||
    (type === "hover" && hovering);
  if (shown) return "visible";
  if (current === "hidden") return "hidden";
  return type === "scroll" || type === "hover" ? "hiding" : "hidden";
}

function reconcile(context: ScrollAreaModelContext): ScrollAreaModelContext {
  return {
    ...context,
    visX: nextVis(
      context.visX,
      context.type,
      context.hovering,
      context.scrollingX,
      context.dragging === "x",
    ),
    visY: nextVis(
      context.visY,
      context.type,
      context.hovering,
      context.scrollingY,
      context.dragging === "y",
    ),
  };
}

function modeOf(context: ScrollAreaModelContext): "active" | "hiding" | "idle" {
  if (context.dragging !== null || context.scrollingX || context.scrollingY) return "active";
  if (context.visX === "hiding" || context.visY === "hiding") return "hiding";
  return "idle";
}

function transition(next: ScrollAreaModelContext) {
  const settled = reconcile(next);
  return { target: `.${modeOf(settled)}` as const, context: settled };
}

export const scrollAreaModel = setup({
  schemas: {
    context: types<ScrollAreaModelContext>(),
    events: {
      SET_TYPE: types<{ readonly scrollbarType: ScrollAreaType }>(),
      HOVER_ENTER: types<{}>(),
      HOVER_LEAVE: types<{}>(),
      SCROLL_Y: types<{}>(),
      SCROLL_X: types<{}>(),
      DRAG_START_Y: types<{}>(),
      DRAG_END: types<{}>(),
      ADVANCE_SCROLL_END: types<{}>(),
      ADVANCE_HIDE_DELAY: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiScrollAreaWidget" as const,
  initial: "idle",
  context: {
    type: "hover",
    hovering: false,
    scrollingX: false,
    scrollingY: false,
    dragging: null,
    visX: "hidden",
    visY: "hidden",
  },
  on: {
    SET_TYPE: ({ context, event }) =>
      transition({ ...context, type: event.scrollbarType }),
    HOVER_ENTER: ({ context }) => transition({ ...context, hovering: true }),
    HOVER_LEAVE: ({ context }) => transition({ ...context, hovering: false }),
    SCROLL_Y: ({ context }) => transition({ ...context, scrollingY: true }),
    SCROLL_X: ({ context }) => transition({ ...context, scrollingX: true }),
    DRAG_START_Y: ({ context }) =>
      context.visY === "hidden" ? {} : transition({ ...context, dragging: "y" }),
    DRAG_END: ({ context }) =>
      context.dragging === null ? {} : transition({ ...context, dragging: null }),
    ADVANCE_SCROLL_END: ({ context }) =>
      transition({ ...context, scrollingX: false, scrollingY: false }),
    ADVANCE_HIDE_DELAY: ({ context }) => {
      const next: ScrollAreaModelContext = {
        ...context,
        scrollingX: false,
        scrollingY: false,
        visX: context.visX === "hiding" ? "hidden" : context.visX,
        visY: context.visY === "hiding" ? "hidden" : context.visY,
      };
      return transition(next);
    },
  },
  states: {
    idle: {},
    active: {},
    hiding: {},
  },
});

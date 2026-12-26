import { setup, types } from "xstate";
import {
  allHandleBounds,
  endDelta,
  fitLayout,
  homeDelta,
  isCollapsed,
  resizeAt,
  resizePanel,
  sameLayout,
  type PanelConstraints,
} from "../../src/resizable/resizable-layout.js";

export type HandleIndex = 0 | 1;
export type Triple = readonly [number, number, number];

export const MBT_PANELS: readonly PanelConstraints[] = [
  { min: 20, max: 40, collapsible: true, collapsed: 0, initial: 30 },
  { min: 20, max: 100, collapsible: false, collapsed: 0, initial: undefined },
  { min: 20, max: 40, collapsible: false, collapsed: 0, initial: 30 },
];

const STEP = 10;
const LARGE_STEP = 20;

export interface ResizableModelContext {
  readonly layout: Triple;
  readonly expandedA: number | null;
  readonly focused: HandleIndex | null;
  readonly activeHandle: HandleIndex | null;
  readonly sessionStart: Triple | null;
  readonly groupDisabled: boolean;
  readonly handle0Disabled: boolean;
  readonly committedOnLastEvent: boolean;
}

function asTriple(layout: readonly number[]): Triple {
  return [layout[0] ?? 0, layout[1] ?? 0, layout[2] ?? 0];
}

export function lockedHandles(context: Pick<ResizableModelContext, "handle0Disabled">): readonly boolean[] {
  return [context.handle0Disabled, false];
}

export function expectedBounds(context: Pick<ResizableModelContext, "layout" | "handle0Disabled">) {
  return allHandleBounds(context.layout, MBT_PANELS, lockedHandles(context));
}

export function isHandleEnabled(
  context: Pick<ResizableModelContext, "groupDisabled" | "handle0Disabled">,
  index: HandleIndex,
): boolean {
  if (context.groupDisabled) return false;
  return index === 0 ? !context.handle0Disabled : true;
}

function rememberCollapsedA(
  prevLayout: Triple,
  nextLayout: Triple,
  expandedA: number | null,
  dragBase: Triple | null = null,
): number | null {
  const panelA = MBT_PANELS[0]!;
  if (!isCollapsed(panelA, nextLayout[0]) || isCollapsed(panelA, prevLayout[0])) {
    return expandedA;
  }
  if (dragBase !== null && !isCollapsed(panelA, dragBase[0])) {
    return dragBase[0];
  }
  return prevLayout[0];
}

function commitSession(context: ResizableModelContext): ResizableModelContext {
  const changed = context.sessionStart !== null && !sameLayout(context.sessionStart, context.layout);
  return {
    ...context,
    activeHandle: null,
    sessionStart: null,
    committedOnLastEvent: changed,
  };
}

function applyStep(context: ResizableModelContext, delta: number) {
  const handle = context.focused;
  if (handle === null || !isHandleEnabled(context, handle)) {
    return { context: { ...context, committedOnLastEvent: false } };
  }
  const next = asTriple(resizeAt(context.layout, MBT_PANELS, handle, delta, 1, lockedHandles(context)));
  const expandedA = rememberCollapsedA(context.layout, next, context.expandedA);
  return {
    target: ".stepping" as const,
    context: {
      ...context,
      layout: next,
      expandedA,
      activeHandle: handle,
      sessionStart: context.sessionStart ?? context.layout,
      committedOnLastEvent: false,
    },
  };
}

function togglePanelA(context: ResizableModelContext, respectLocked: boolean): ResizableModelContext {
  const panelA = MBT_PANELS[0]!;
  const locked = respectLocked ? lockedHandles(context) : [];
  if (isCollapsed(panelA, context.layout[0])) {
    const target = Math.max(panelA.min, context.expandedA ?? panelA.initial ?? panelA.min);
    const next = asTriple(resizePanel(context.layout, MBT_PANELS, 0, target, 1, locked));
    const expanded = !isCollapsed(panelA, next[0]) && !sameLayout(context.layout, next);
    return {
      ...context,
      layout: expanded ? next : context.layout,
      committedOnLastEvent: expanded,
    };
  }
  const next = asTriple(resizePanel(context.layout, MBT_PANELS, 0, panelA.collapsed, 1, locked));
  const collapsed = isCollapsed(panelA, next[0]) && !sameLayout(context.layout, next);
  return {
    ...context,
    layout: collapsed ? next : context.layout,
    expandedA: collapsed ? context.layout[0] : context.expandedA,
    committedOnLastEvent: collapsed,
  };
}

function startDrag(context: ResizableModelContext, index: HandleIndex) {
  if (!isHandleEnabled(context, index)) {
    return { context: { ...context, committedOnLastEvent: false } };
  }
  const settled = commitSession(context);
  return {
    target: "#jokiResizableWidget.dragging" as const,
    context: {
      ...settled,
      activeHandle: index,
      sessionStart: settled.layout,
    },
  };
}

export const resizableModel = setup({
  schemas: {
    context: types<ResizableModelContext>(),
    events: {
      FOCUS_HANDLE: types<{ readonly index: HandleIndex }>(),
      ARROW_RIGHT: types<{}>(),
      ARROW_LEFT: types<{}>(),
      SHIFT_ARROW_RIGHT: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      ENTER: types<{}>(),
      KEY_UP: types<{}>(),
      LEAVE: types<{}>(),
      DBLCLICK_HANDLE: types<{ readonly index: HandleIndex }>(),
      START_DRAG: types<{ readonly index: HandleIndex }>(),
      DRAG_MOVE: types<{ readonly deltaPercent: number }>(),
      POINTER_UP: types<{}>(),
      ESCAPE_DRAG: types<{}>(),
      TOGGLE_HANDLE0_DISABLED: types<{}>(),
      TOGGLE_GROUP_DISABLED: types<{}>(),
      IMPERATIVE_COLLAPSE_A: types<{}>(),
      IMPERATIVE_EXPAND_A: types<{}>(),
      IMPERATIVE_SET_LAYOUT: types<{ readonly layout: Triple }>(),
    },
  },
}).createMachine({
  id: "jokiResizableWidget" as const,
  initial: "outside",
  context: {
    layout: [30, 40, 30] as const,
    expandedA: null,
    focused: null,
    activeHandle: null,
    sessionStart: null,
    groupDisabled: false,
    handle0Disabled: false,
    committedOnLastEvent: false,
  },
  on: {
    TOGGLE_HANDLE0_DISABLED: ({ context }) => {
      const nextDisabled = !context.handle0Disabled;
      if (nextDisabled && context.activeHandle === 0) {
        return {
          target: ".outside" as const,
          context: {
            ...commitSession(context),
            focused: null,
            handle0Disabled: true,
          },
        };
      }
      return {
        context: {
          ...context,
          handle0Disabled: nextDisabled,
          focused: nextDisabled && context.focused === 0 ? null : context.focused,
          committedOnLastEvent: false,
        },
      };
    },
    TOGGLE_GROUP_DISABLED: ({ context }) => {
      const nextDisabled = !context.groupDisabled;
      if (nextDisabled) {
        return {
          target: ".outside" as const,
          context: {
            ...commitSession(context),
            focused: null,
            groupDisabled: true,
          },
        };
      }
      return {
        context: {
          ...context,
          groupDisabled: false,
          committedOnLastEvent: false,
        },
      };
    },
  },
  states: {
    outside: {
      on: {
        FOCUS_HANDLE: ({ context, event }) => {
          if (!isHandleEnabled(context, event.index)) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return {
            target: "focused",
            context: { ...context, focused: event.index, committedOnLastEvent: false },
          };
        },
        DBLCLICK_HANDLE: ({ context, event }) => {
          if (event.index !== 0 || !isHandleEnabled(context, 0)) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return { context: togglePanelA(context, true) };
        },
        IMPERATIVE_COLLAPSE_A: ({ context }) => {
          if (isCollapsed(MBT_PANELS[0]!, context.layout[0])) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return { context: togglePanelA(context, false) };
        },
        IMPERATIVE_EXPAND_A: ({ context }) => {
          if (!isCollapsed(MBT_PANELS[0]!, context.layout[0])) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return { context: togglePanelA(context, false) };
        },
        IMPERATIVE_SET_LAYOUT: ({ context, event }) => {
          const next = asTriple(fitLayout(event.layout, MBT_PANELS));
          const changed = !sameLayout(context.layout, next);
          return {
            context: {
              ...context,
              layout: next,
              expandedA: rememberCollapsedA(context.layout, next, context.expandedA),
              committedOnLastEvent: changed,
            },
          };
        },
        START_DRAG: ({ context, event }) => startDrag(context, event.index),
      },
    },
    focused: {
      initial: "ready",
      on: {
        ARROW_RIGHT: ({ context }) => applyStep(context, STEP),
        ARROW_LEFT: ({ context }) => applyStep(context, -STEP),
        SHIFT_ARROW_RIGHT: ({ context }) => applyStep(context, LARGE_STEP),
        HOME: ({ context }) => {
          const handle = context.focused;
          if (handle === null) return { context: { ...context, committedOnLastEvent: false } };
          return applyStep(context, homeDelta(context.layout, MBT_PANELS, handle));
        },
        END: ({ context }) => {
          const handle = context.focused;
          if (handle === null) return { context: { ...context, committedOnLastEvent: false } };
          return applyStep(context, endDelta(context.layout, MBT_PANELS, handle));
        },
        ENTER: ({ context }) => {
          const handle = context.focused;
          if (handle !== 0 || !isHandleEnabled(context, 0)) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return { context: togglePanelA(context, true) };
        },
        START_DRAG: ({ context, event }) => startDrag(context, event.index),
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...commitSession(context), focused: null },
        }),
      },
      states: {
        ready: {
          on: {
            FOCUS_HANDLE: ({ context, event }) => {
              if (!isHandleEnabled(context, event.index)) {
                return { context: { ...context, committedOnLastEvent: false } };
              }
              return {
                context: { ...context, focused: event.index, committedOnLastEvent: false },
              };
            },
          },
        },
        stepping: {
          on: {
            KEY_UP: ({ context }) => ({
              target: "ready",
              context: commitSession(context),
            }),
          },
        },
      },
    },
    dragging: {
      on: {
        DRAG_MOVE: ({ context, event }) => {
          const handle = context.activeHandle;
          const base = context.sessionStart;
          if (handle === null || base === null) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          const next = asTriple(resizeAt(base, MBT_PANELS, handle, event.deltaPercent, 0.5, lockedHandles(context)));
          return {
            context: {
              ...context,
              layout: next,
              expandedA: rememberCollapsedA(context.layout, next, context.expandedA, base),
              committedOnLastEvent: false,
            },
          };
        },
        POINTER_UP: ({ context }) => ({
          target: context.focused !== null ? "focused" : "outside",
          context: commitSession(context),
        }),
        ESCAPE_DRAG: ({ context }) => ({
          target: context.focused !== null ? "focused" : "outside",
          context: {
            ...context,
            layout: context.sessionStart ?? context.layout,
            activeHandle: null,
            sessionStart: null,
            committedOnLastEvent: false,
          },
        }),
      },
    },
  },
});

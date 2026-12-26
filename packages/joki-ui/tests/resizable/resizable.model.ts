import { setup, types } from "xstate";

export type HandleIndex = 0 | 1;
export type Triple = readonly [number, number, number];

const A_MIN = 20;
const A_MAX = 40;
const B_MIN = 20;
const B_MAX = 100;
const C_MIN = 20;
const C_MAX = 40;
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

export function isPanelACollapsed(layout: Triple): boolean {
  return layout[0] === 0;
}

export function isHandleEnabled(
  context: Pick<ResizableModelContext, "groupDisabled" | "handle0Disabled">,
  index: HandleIndex,
): boolean {
  if (context.groupDisabled) return false;
  return index === 0 ? !context.handle0Disabled : true;
}

function sameTriple(a: Triple, b: Triple): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function settleA(target: number, current: number, threshold: number): number {
  if (target >= A_MIN) return clamp(target, A_MIN, A_MAX);
  if (current === 0) return target > A_MIN * (1 - threshold) ? A_MIN : 0;
  return target < A_MIN * threshold ? 0 : A_MIN;
}

function oracleResize(
  layout: Triple,
  handle: HandleIndex,
  delta: number,
  threshold: number,
  handle0Disabled: boolean,
): Triple {
  if (delta === 0) return layout;
  const [a, b, c] = layout;
  if (handle === 0) {
    if (handle0Disabled) return layout;
    if (delta > 0) {
      const capacity = b - B_MIN + (c - C_MIN);
      const wanted = settleA(a + Math.min(delta, A_MAX - a, capacity), a, threshold) - a;
      if (wanted <= 0) return layout;
      const fromB = Math.min(wanted, b - B_MIN);
      const fromC = Math.min(wanted - fromB, c - C_MIN);
      const given = fromB + fromC;
      if (given <= 0) return layout;
      return [a + given, b - fromB, c - fromC];
    }
    const asked = Math.min(-delta, B_MAX - b, a);
    const nextA = settleA(a - asked, a, threshold);
    const given = a - nextA;
    if (given <= 0) return layout;
    return [nextA, b + given, c];
  }
  if (delta > 0) {
    const given = Math.min(delta, B_MAX - b, c - C_MIN);
    if (given <= 0) return layout;
    return [a, b + given, c - given];
  }
  const capacity = b - B_MIN + (handle0Disabled ? 0 : a);
  const wanted = Math.min(-delta, C_MAX - c, capacity);
  if (wanted <= 0) return layout;
  const fromB = Math.min(wanted, b - B_MIN);
  let fromA = 0;
  if (!handle0Disabled && wanted > fromB) {
    const remaining = wanted - fromB;
    let nextA = settleA(a - remaining, a, threshold);
    if (fromB + (a - nextA) > C_MAX - c) {
      nextA = Math.min(a, Math.max(A_MIN, a - remaining));
    }
    fromA = a - nextA;
  }
  const given = fromB + fromA;
  if (given <= 0) return layout;
  return [a - fromA, b - fromB, c + given];
}

export function expectedBounds(
  context: Pick<ResizableModelContext, "layout" | "handle0Disabled">,
): readonly [readonly [number, number], readonly [number, number]] {
  const h0Min = oracleResize(context.layout, 0, -context.layout[0], 1, context.handle0Disabled)[0];
  const h0Max = oracleResize(context.layout, 0, A_MAX - context.layout[0], 1, context.handle0Disabled)[0];
  const h1Min = oracleResize(context.layout, 1, B_MIN - context.layout[1], 1, context.handle0Disabled)[1];
  const h1Max = oracleResize(context.layout, 1, B_MAX - context.layout[1], 1, context.handle0Disabled)[1];
  return [
    [h0Min, h0Max],
    [h1Min, h1Max],
  ];
}

function rememberCollapsedA(
  prevLayout: Triple,
  nextLayout: Triple,
  expandedA: number | null,
  dragBase: Triple | null = null,
): number | null {
  if (nextLayout[0] !== 0 || prevLayout[0] === 0) return expandedA;
  if (dragBase !== null && dragBase[0] !== 0) return dragBase[0];
  return prevLayout[0];
}

function commitSession(context: ResizableModelContext): ResizableModelContext {
  const changed = context.sessionStart !== null && !sameTriple(context.sessionStart, context.layout);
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
  const next = oracleResize(context.layout, handle, delta, 1, context.handle0Disabled);
  return {
    target: ".stepping" as const,
    context: {
      ...context,
      layout: next,
      expandedA: rememberCollapsedA(context.layout, next, context.expandedA),
      activeHandle: handle,
      sessionStart: context.sessionStart ?? context.layout,
      committedOnLastEvent: false,
    },
  };
}

function togglePanelA(context: ResizableModelContext, respectLocked: boolean): ResizableModelContext {
  const locked = respectLocked && context.handle0Disabled;
  if (context.layout[0] === 0) {
    const target = Math.max(A_MIN, context.expandedA ?? 30);
    const next = oracleResize(context.layout, 0, target, 1, locked);
    const expanded = next[0] > 0 && !sameTriple(context.layout, next);
    return {
      ...context,
      layout: expanded ? next : context.layout,
      committedOnLastEvent: expanded,
    };
  }
  const next = oracleResize(context.layout, 0, -context.layout[0], 1, locked);
  const collapsed = next[0] === 0 && !sameTriple(context.layout, next);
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
          if (isPanelACollapsed(context.layout)) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return { context: togglePanelA(context, false) };
        },
        IMPERATIVE_EXPAND_A: ({ context }) => {
          if (!isPanelACollapsed(context.layout)) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return { context: togglePanelA(context, false) };
        },
        IMPERATIVE_SET_LAYOUT: ({ context, event }) => {
          const next = event.layout;
          const changed = !sameTriple(context.layout, next);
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
          const delta = handle === 0 ? -context.layout[0] : B_MIN - context.layout[1];
          return applyStep(context, delta);
        },
        END: ({ context }) => {
          const handle = context.focused;
          if (handle === null) return { context: { ...context, committedOnLastEvent: false } };
          const delta = handle === 0 ? A_MAX - context.layout[0] : B_MAX - context.layout[1];
          return applyStep(context, delta);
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
          const next = oracleResize(base, handle, event.deltaPercent, 0.5, context.handle0Disabled);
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

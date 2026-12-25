/* Shared hover intent for tooltips, hover cards and navigation menus: open and close delays,
   hover presets, a warm group (one open at a time, next opens at once within 400 ms), touch
   filtering, immediate focus opening, and safe-area pointer corridors.

   The delay presets, warm group window, convex-hull bridge and aiming-triangle safe area follow
   the design of ui-sdk's popup hover helpers (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/popups/{hover,bridge,safe-area,popup-hover-presets,popup-features}.ts,
   commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { createActor, setup, types } from "xstate";

/** A 2D viewport coordinate (typically `clientX` / `clientY`). */
export interface HoverPoint {
  readonly x: number;
  readonly y: number;
}

/** A bounding box in viewport coordinates (satisfied by `DOMRect`). */
export interface HoverRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Anything whose viewport box can be measured on demand (such as an `HTMLElement`). */
export interface HoverRectTarget {
  getBoundingClientRect(): HoverRect;
}

/** Milliseconds after a warm-group member closes during which the next member opens at once. */
export const HOVER_WARM_WINDOW_MS = 400;

/** Default rest timeout (ms) before an aiming-triangle safe area expires. */
export const SAFE_AREA_REST_MS = 300;

/** Default perpendicular padding (px) around the target edge of a safe-area triangle. */
export const SAFE_AREA_EDGE_PADDING = 8;

/** Default padding (px) grown around trigger and content boxes for the bridge corridor. */
export const HOVER_CORRIDOR_PADDING = 4;

/** Timing preset for a hover-triggered popup. */
export interface HoverPreset {
  readonly openDelay: number;
  readonly closeDelay: number;
  readonly focusDelay: number;
}

/** Built-in hover timing preset names. */
export type HoverPresetName = "tooltip" | "hoverCard";

/** Tooltip timing preset: 600 ms open, 0 ms close, immediate focus opening. */
export const TOOLTIP_HOVER_PRESET: HoverPreset = {
  openDelay: 600,
  closeDelay: 0,
  focusDelay: 0,
};

/** Hover card timing preset: 600 ms open, 300 ms close, immediate focus opening. */
export const HOVER_CARD_HOVER_PRESET: HoverPreset = {
  openDelay: 600,
  closeDelay: 300,
  focusDelay: 0,
};

/** Built-in hover timing presets keyed by name. */
export const HOVER_PRESETS: Readonly<Record<HoverPresetName, HoverPreset>> = {
  tooltip: TOOLTIP_HOVER_PRESET,
  hoverCard: HOVER_CARD_HOVER_PRESET,
};

export type MaybeGetter<Value> = Value | (() => Value);

function readValue<Value>(value: MaybeGetter<Value>): Value {
  return typeof value === "function" ? (value as () => Value)() : value;
}

function cross(a: HoverPoint, b: HoverPoint, c: HoverPoint): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function convexHull(points: readonly HoverPoint[]): HoverPoint[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const buildHalf = (list: readonly HoverPoint[]): HoverPoint[] => {
    const chain: HoverPoint[] = [];
    for (const point of list) {
      while (chain.length >= 2) {
        const prev = chain[chain.length - 2];
        const last = chain[chain.length - 1];
        if (!prev || !last || cross(prev, last, point) > 0) break;
        chain.pop();
      }
      chain.push(point);
    }
    chain.pop();
    return chain;
  };
  return [...buildHalf(sorted), ...buildHalf([...sorted].reverse())];
}

/**
 * Builds a point-in-corridor test covering both `trigger` and `content` and the gap between them,
 * as the convex hull of both boxes grown by `padding`. The pointer can leave the trigger from any
 * edge (even diagonally) while moving toward the content without closing the popup.
 */
export function bridgeBetween(
  trigger: HoverRect,
  content: HoverRect,
  padding = HOVER_CORRIDOR_PADDING,
): (point: HoverPoint) => boolean {
  const corners: HoverPoint[] = [trigger, content].flatMap((box) => [
    { x: box.left - padding, y: box.top - padding },
    { x: box.right + padding, y: box.top - padding },
    { x: box.right + padding, y: box.bottom + padding },
    { x: box.left - padding, y: box.bottom + padding },
  ]);
  const hull = convexHull(corners);
  if (hull.length < 3) return () => false;
  return (point: HoverPoint) => {
    for (let index = 0; index < hull.length; index++) {
      const from = hull[index];
      const to = hull[(index + 1) % hull.length];
      if (!from || !to) continue;
      if ((to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x) < 0) {
        return false;
      }
    }
    return true;
  };
}

function inTriangle(p: HoverPoint, a: HoverPoint, b: HoverPoint, c: HoverPoint): boolean {
  const d1 = cross(p, a, b);
  const d2 = cross(p, b, c);
  const d3 = cross(p, c, a);
  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNegative && hasPositive);
}

/** Axis along which the popup sits relative to its trigger: `"x"` beside it, `"y"` above or below. */
export type SafeAreaAxis = "x" | "y";

export interface SafeAreaOptions {
  /** Milliseconds the pointer may rest inside the triangle before it expires. Defaults to `300`. */
  readonly restTimeout?: number;
  /** Perpendicular padding (px) added to each end of the target's near edge. Defaults to `8`. */
  readonly edgePadding?: number;
}

/**
 * Tracks a directional safe-area triangle from where the pointer left a trigger to the near edge
 * of its open popup, so crossing sibling triggers on the way to the popup does not switch to them
 * until the pointer leaves the triangle, moves away from the popup, or rests for `restTimeout`.
 */
export function createSafeArea(options?: SafeAreaOptions) {
  const restTimeout = options?.restTimeout ?? SAFE_AREA_REST_MS;
  const edgePadding = options?.edgePadding ?? SAFE_AREA_EDGE_PADDING;
  let apex: HoverPoint | undefined;
  let target: HoverRectTarget | undefined;
  let axis: SafeAreaAxis = "x";
  let last: HoverPoint | undefined;
  let restTimer: ReturnType<typeof setTimeout> | undefined;
  let expired = false;

  function clearTimer(): void {
    if (restTimer !== undefined) {
      clearTimeout(restTimer);
      restTimer = undefined;
    }
  }

  return {
    /** Starts tracking from `point` (where the pointer left the trigger) toward `popup`. */
    start(point: HoverPoint, popup: HoverRectTarget, along: SafeAreaAxis = "x"): void {
      clearTimer();
      apex = point;
      last = point;
      target = popup;
      axis = along;
      expired = false;
    },
    /** Stops tracking and cancels any pending rest timer. */
    stop(): void {
      clearTimer();
      apex = undefined;
      target = undefined;
      last = undefined;
      expired = false;
    },
    /** Whether a safe area is currently active and has not expired. */
    active: (): boolean => apex !== undefined && !expired,
    /**
     * Returns `true` while `point` stays inside the aiming triangle and progresses toward the
     * target's near edge. Invokes `onRest` if the pointer stops inside the area for `restTimeout`.
     */
    contains(point: HoverPoint, onRest: () => void): boolean {
      if (!apex || !target || expired) return false;
      const rect = target.getBoundingClientRect();
      const near =
        axis === "x"
          ? rect.left >= apex.x
            ? rect.left
            : rect.right
          : rect.top >= apex.y
            ? rect.top
            : rect.bottom;
      const inside =
        axis === "x"
          ? inTriangle(
              point,
              apex,
              { x: near, y: rect.top - edgePadding },
              { x: near, y: rect.bottom + edgePadding },
            )
          : inTriangle(
              point,
              apex,
              { x: rect.left - edgePadding, y: near },
              { x: rect.right + edgePadding, y: near },
            );
      const progressing = !last || Math.abs(near - point[axis]) <= Math.abs(near - last[axis]) + 1;
      last = point;
      clearTimer();
      if (!inside || !progressing) return false;
      restTimer = setTimeout(() => {
        restTimer = undefined;
        expired = true;
        onRest();
      }, restTimeout);
      return true;
    },
  };
}

export type SafeArea = ReturnType<typeof createSafeArea>;

/** A popup participating in a warm group. */
export interface HoverWarmGroupMember {
  close(): void;
}

export interface HoverWarmGroupOptions {
  /** Milliseconds after closing during which the next member opens without delay. Defaults to `400`. */
  readonly windowMs?: number;
  /** Clock in milliseconds. Defaults to `() => performance.now()`. */
  readonly now?: () => number;
}

/**
 * Coordinates a group of hover popups (such as tooltips) so only one is open at a time and the
 * next opens at once while one is open or within `windowMs` (default 400 ms) of closing.
 */
export function createHoverWarmGroup(options?: HoverWarmGroupOptions) {
  const windowMs = options?.windowMs ?? HOVER_WARM_WINDOW_MS;
  const now = options?.now ?? (() => performance.now());
  let active: HoverWarmGroupMember | undefined;
  let closedAt = -Infinity;

  const isWarm = (): boolean => active !== undefined || now() - closedAt < windowMs;

  return {
    /** Whether a member is open or closed within the warm window. */
    isWarm,
    /** Returns `0` while warm, otherwise `delay`. */
    resolveDelay: (delay: number): number => (isWarm() ? 0 : delay),
    /**
     * Makes `member` the sole active member, closing any previously active one. Returns whether
     * the group was already warm before this activation.
     */
    activate(member: HoverWarmGroupMember): boolean {
      const warm = isWarm();
      const previous = active;
      active = member;
      if (previous !== undefined && previous !== member) {
        previous.close();
      }
      return warm;
    },
    /** Marks `member` closed and starts the warm window if it was the active member. */
    deactivate(member: HoverWarmGroupMember): void {
      if (active !== member) return;
      active = undefined;
      closedAt = now();
    },
    /** Detaches `member` (for example on unmount) without closing another active member. */
    remove(member: HoverWarmGroupMember): void {
      if (active === member) active = undefined;
    },
    /** Resets the group to its initial cold state. */
    reset(): void {
      active = undefined;
      closedAt = -Infinity;
    },
  };
}

export type HoverWarmGroup = ReturnType<typeof createHoverWarmGroup>;

/** Default module-scoped warm group (one open at a time, 400 ms warm window). */
export const defaultHoverWarmGroup: HoverWarmGroup = createHoverWarmGroup();

/** What opened the popup. */
export type HoverOpener = "hover" | "focus" | "external";

/** Explicit states of `hoverIntentMachine`. */
export type HoverIntentState = "idle" | "opening" | "open" | "bridging" | "closing";

export interface HoverOpenDetails {
  readonly by: Exclude<HoverOpener, "external">;
  /** Whether the open skipped its delay because the warm group was already warm. */
  readonly instant: boolean;
}

export interface HoverCloseDetails {
  readonly reason: "hover-leave" | "focus-leave" | "warm-group" | "imperative";
}

export interface HoverIntentMachineInput {
  readonly open: (by: Exclude<HoverOpener, "external">) => void;
  readonly close: (reason: HoverCloseDetails["reason"]) => void;
  readonly canOpen: () => boolean;
  readonly canCloseOnHover: () => boolean;
  readonly startBridge: () => void;
  readonly stopBridge: () => void;
}

interface HoverIntentMachineContext {
  readonly input: HoverIntentMachineInput;
  readonly opener: HoverOpener | null;
  readonly pendingOpener: Exclude<HoverOpener, "external"> | null;
  readonly openDelay: number;
  readonly closeDelay: number;
}

type HoverIntentMachineEvent =
  | { readonly type: "ENTER_TRIGGER"; readonly delay: number }
  | { readonly type: "LEAVE_TRIGGER"; readonly inCorridor: boolean; readonly closeDelay: number }
  | { readonly type: "ENTER_CONTENT" }
  | { readonly type: "LEAVE_CONTENT"; readonly inCorridor: boolean; readonly closeDelay: number }
  | { readonly type: "CORRIDOR_EXIT"; readonly closeDelay: number }
  | { readonly type: "FOCUS"; readonly delay: number }
  | { readonly type: "BLUR" }
  | { readonly type: "CLOSE"; readonly reason: HoverCloseDetails["reason"] }
  | { readonly type: "SYNC_OPEN"; readonly opener?: HoverOpener }
  | { readonly type: "SYNC_CLOSE" }
  | { readonly type: "CLEAR" };

type Payload<Type extends HoverIntentMachineEvent["type"]> = Omit<
  Extract<HoverIntentMachineEvent, { type: Type }>,
  "type"
>;

/**
 * State machine governing interleaved hover open/close delays, focus promotion, safe-corridor
 * bridging, and external open/close synchronization.
 */
export const hoverIntentMachine = setup({
  schemas: {
    input: types<HoverIntentMachineInput>(),
    context: types<HoverIntentMachineContext>(),
    events: {
      ENTER_TRIGGER: types<Payload<"ENTER_TRIGGER">>(),
      LEAVE_TRIGGER: types<Payload<"LEAVE_TRIGGER">>(),
      ENTER_CONTENT: types<Payload<"ENTER_CONTENT">>(),
      LEAVE_CONTENT: types<Payload<"LEAVE_CONTENT">>(),
      CORRIDOR_EXIT: types<Payload<"CORRIDOR_EXIT">>(),
      FOCUS: types<Payload<"FOCUS">>(),
      BLUR: types<Payload<"BLUR">>(),
      CLOSE: types<Payload<"CLOSE">>(),
      SYNC_OPEN: types<Payload<"SYNC_OPEN">>(),
      SYNC_CLOSE: types<Payload<"SYNC_CLOSE">>(),
      CLEAR: types<Payload<"CLEAR">>(),
    },
  },
  delays: {
    openDelay: ({ context }) => context.openDelay,
    closeDelay: ({ context }) => context.closeDelay,
  },
  actions: {
    openHover: ({ context }: { context: HoverIntentMachineContext }) => context.input.open("hover"),
    openFocus: ({ context }: { context: HoverIntentMachineContext }) => context.input.open("focus"),
    closeHoverLeave: ({ context }: { context: HoverIntentMachineContext }) => context.input.close("hover-leave"),
    closeFocusLeave: ({ context }: { context: HoverIntentMachineContext }) => context.input.close("focus-leave"),
    closeWithReason: ({
      context,
      event,
    }: {
      context: HoverIntentMachineContext;
      event: { readonly reason: HoverCloseDetails["reason"] };
    }) => context.input.close(event.reason),
    startBridge: ({ context }: { context: HoverIntentMachineContext }) => context.input.startBridge(),
    stopBridge: ({ context }: { context: HoverIntentMachineContext }) => context.input.stopBridge(),
  },
}).createMachine({
  id: "hoverIntent" as const,
  initial: "idle",
  context: ({ input }) => ({
    input,
    opener: null,
    pendingOpener: null,
    openDelay: 0,
    closeDelay: 0,
  }),
  on: {
    ENTER_TRIGGER: () => ({}),
    LEAVE_TRIGGER: () => ({}),
    ENTER_CONTENT: () => ({}),
    LEAVE_CONTENT: () => ({}),
    CORRIDOR_EXIT: () => ({}),
    FOCUS: () => ({}),
    BLUR: () => ({}),
    CLOSE: () => ({}),
    SYNC_OPEN: () => ({}),
    SYNC_CLOSE: () => ({}),
    CLEAR: () => ({}),
  },
  states: {
    idle: {
      on: {
        ENTER_TRIGGER: (args, enq) => {
          if (!args.context.input.canOpen()) return {};
          if (args.event.delay <= 0) {
            enq(args.actions.openHover, args);
            return {
              target: "open",
              context: { ...args.context, opener: "hover", pendingOpener: null, openDelay: 0 },
            };
          }
          return {
            target: "opening",
            context: { ...args.context, pendingOpener: "hover", openDelay: args.event.delay },
          };
        },
        FOCUS: (args, enq) => {
          if (!args.context.input.canOpen()) return {};
          if (args.event.delay <= 0) {
            enq(args.actions.openFocus, args);
            return {
              target: "open",
              context: { ...args.context, opener: "focus", pendingOpener: null, openDelay: 0 },
            };
          }
          return {
            target: "opening",
            context: { ...args.context, pendingOpener: "focus", openDelay: args.event.delay },
          };
        },
        SYNC_OPEN: ({ context, event }) => ({
          target: "open",
          context: { ...context, opener: event.opener ?? "external", pendingOpener: null, openDelay: 0 },
        }),
      },
    },
    opening: {
      after: {
        openDelay: (args, enq) => {
          if (!args.context.input.canOpen()) {
            return {
              target: "idle",
              context: { ...args.context, pendingOpener: null, openDelay: 0 },
            };
          }
          const by = args.context.pendingOpener ?? "hover";
          enq(by === "focus" ? args.actions.openFocus : args.actions.openHover, args);
          return {
            target: "open",
            context: { ...args.context, opener: by, pendingOpener: null, openDelay: 0 },
          };
        },
      },
      on: {
        ENTER_TRIGGER: (args, enq) => {
          if (args.event.delay <= 0 && args.context.input.canOpen()) {
            enq(args.actions.openHover, args);
            return {
              target: "open",
              context: { ...args.context, opener: "hover", pendingOpener: null, openDelay: 0 },
            };
          }
          return {};
        },
        LEAVE_TRIGGER: ({ context }) =>
          context.pendingOpener === "hover"
            ? { target: "idle", context: { ...context, pendingOpener: null, openDelay: 0 } }
            : {},
        FOCUS: (args, enq) => {
          if (!args.context.input.canOpen()) return {};
          if (args.event.delay <= 0) {
            enq(args.actions.openFocus, args);
            return {
              target: "open",
              context: { ...args.context, opener: "focus", pendingOpener: null, openDelay: 0 },
            };
          }
          if (args.context.pendingOpener !== "focus") {
            return {
              target: "opening",
              reenter: true,
              context: { ...args.context, pendingOpener: "focus", openDelay: args.event.delay },
            };
          }
          return {};
        },
        BLUR: ({ context }) =>
          context.pendingOpener === "focus"
            ? { target: "idle", context: { ...context, pendingOpener: null, openDelay: 0 } }
            : {},
        SYNC_OPEN: ({ context, event }) => ({
          target: "open",
          context: { ...context, opener: event.opener ?? "external", pendingOpener: null, openDelay: 0 },
        }),
        CLOSE: ({ context }) => ({
          target: "idle",
          context: { ...context, pendingOpener: null, openDelay: 0 },
        }),
        SYNC_CLOSE: ({ context }) => ({
          target: "idle",
          context: { ...context, pendingOpener: null, openDelay: 0 },
        }),
        CLEAR: ({ context }) => ({
          target: "idle",
          context: { ...context, pendingOpener: null, openDelay: 0 },
        }),
      },
    },
    open: {
      on: {
        FOCUS: ({ context }) =>
          context.opener === "hover" ? { context: { ...context, opener: "focus" } } : {},
        LEAVE_TRIGGER: (args, enq) => {
          if (args.context.opener !== "hover" || !args.context.input.canCloseOnHover()) return {};
          if (args.event.inCorridor) {
            return { target: "bridging", context: { ...args.context, closeDelay: args.event.closeDelay } };
          }
          if (args.event.closeDelay <= 0) {
            enq(args.actions.closeHoverLeave, args);
            return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0 } };
          }
          return { target: "closing", context: { ...args.context, closeDelay: args.event.closeDelay } };
        },
        LEAVE_CONTENT: (args, enq) => {
          if (args.context.opener !== "hover" || !args.context.input.canCloseOnHover()) return {};
          if (args.event.inCorridor) {
            return { target: "bridging", context: { ...args.context, closeDelay: args.event.closeDelay } };
          }
          if (args.event.closeDelay <= 0) {
            enq(args.actions.closeHoverLeave, args);
            return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0 } };
          }
          return { target: "closing", context: { ...args.context, closeDelay: args.event.closeDelay } };
        },
        BLUR: (args, enq) => {
          if (args.context.opener !== "focus") return {};
          enq(args.actions.closeFocusLeave, args);
          return { target: "idle", context: { ...args.context, opener: null } };
        },
        CLOSE: (args, enq) => {
          enq(args.actions.closeWithReason, args);
          return { target: "idle", context: { ...args.context, opener: null } };
        },
        SYNC_CLOSE: ({ context }) => ({
          target: "idle",
          context: { ...context, opener: null },
        }),
      },
    },
    bridging: {
      entry: (args, enq) => {
        enq(args.actions.startBridge, args);
      },
      exit: (args, enq) => {
        enq(args.actions.stopBridge, args);
      },
      on: {
        ENTER_TRIGGER: () => ({ target: "open" }),
        ENTER_CONTENT: () => ({ target: "open" }),
        FOCUS: ({ context }) => ({ target: "open", context: { ...context, opener: "focus" } }),
        CORRIDOR_EXIT: (args, enq) => {
          if (!args.context.input.canCloseOnHover()) {
            return { target: "open", context: { ...args.context, closeDelay: 0 } };
          }
          if (args.event.closeDelay <= 0) {
            enq(args.actions.closeHoverLeave, args);
            return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0 } };
          }
          return { target: "closing", context: { ...args.context, closeDelay: args.event.closeDelay } };
        },
        CLOSE: (args, enq) => {
          enq(args.actions.closeWithReason, args);
          return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0 } };
        },
        SYNC_CLOSE: ({ context }) => ({
          target: "idle",
          context: { ...context, opener: null, closeDelay: 0 },
        }),
        CLEAR: () => ({ target: "open" }),
      },
    },
    closing: {
      after: {
        closeDelay: (args, enq) => {
          if (!args.context.input.canCloseOnHover()) {
            return { target: "open", context: { ...args.context, closeDelay: 0 } };
          }
          enq(args.actions.closeHoverLeave, args);
          return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0 } };
        },
      },
      on: {
        ENTER_TRIGGER: ({ context }) => ({ target: "open", context: { ...context, closeDelay: 0 } }),
        ENTER_CONTENT: ({ context }) => ({ target: "open", context: { ...context, closeDelay: 0 } }),
        FOCUS: ({ context }) => ({
          target: "open",
          context: { ...context, opener: "focus", closeDelay: 0 },
        }),
        CLOSE: (args, enq) => {
          enq(args.actions.closeWithReason, args);
          return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0 } };
        },
        SYNC_CLOSE: ({ context }) => ({
          target: "idle",
          context: { ...context, opener: null, closeDelay: 0 },
        }),
        CLEAR: ({ context }) => ({ target: "open", context: { ...context, closeDelay: 0 } }),
      },
    },
  },
});

export interface HoverIntentOptions {
  /** Named timing preset (`"tooltip"` 600/0 ms, `"hoverCard"` 600/300 ms) or custom preset object. */
  readonly preset?: HoverPresetName | HoverPreset;
  /** Milliseconds before opening on pointer hover. Overrides the preset's `openDelay`. Defaults to `600`. */
  readonly openDelay?: MaybeGetter<number>;
  /** Milliseconds before closing after leaving trigger and content. Overrides the preset's `closeDelay`. Defaults to `0`. */
  readonly closeDelay?: MaybeGetter<number>;
  /** Milliseconds before opening on focus. Overrides the preset's `focusDelay`. Defaults to `0` (opens at once). */
  readonly focusDelay?: MaybeGetter<number>;
  /** Trigger element, looked up live for corridor geometry and focus containment. */
  readonly trigger?: () => HTMLElement | null | undefined;
  /** Content element, looked up live for corridor geometry and focus containment. */
  readonly content?: () => HTMLElement | null | undefined;
  /** Optional warm group coordinating single-open and instant reopen within the warm window. */
  readonly warmGroup?: HoverWarmGroup | null;
  /** Padding (px) grown around trigger and content rects for the safe corridor hull. Defaults to `4`. */
  readonly corridorPadding?: number;
  /** Disables hover and focus opening when `true`. */
  readonly disabled?: MaybeGetter<boolean>;
  /** Called when hover or focus opens the popup. */
  readonly onOpen?: (details: HoverOpenDetails) => void;
  /** Called when hover leave, focus leave, warm-group takeover, or `close()` closes the popup. */
  readonly onClose?: (details: HoverCloseDetails) => void;
}

export type HoverPointerEnterEvent = Pick<PointerEvent, "pointerType">;
export type HoverPointerLeaveEvent = Pick<
  PointerEvent,
  "pointerType" | "clientX" | "clientY" | "relatedTarget"
>;
export type HoverFocusLeaveEvent = Pick<FocusEvent, "relatedTarget">;

function isTouchEvent(event: Pick<PointerEvent, "pointerType"> | undefined): boolean {
  return event?.pointerType === "touch";
}

function hasArea(rect: HoverRect): boolean {
  return rect.right > rect.left || rect.bottom > rect.top;
}

function resolvePreset(preset: HoverPresetName | HoverPreset | undefined): HoverPreset {
  if (preset === undefined) return TOOLTIP_HOVER_PRESET;
  return typeof preset === "string" ? HOVER_PRESETS[preset] : preset;
}

/**
 * Coordinates pointer hover, keyboard focus, open/close delays, warm-group instant handoff, and
 * trigger-to-content safe-corridor bridging for a single hover-triggered popup.
 */
export function createHoverIntent(options: HoverIntentOptions = {}) {
  const preset = resolvePreset(options.preset);
  const corridorPadding = options.corridorPadding ?? HOVER_CORRIDOR_PADDING;
  const warmGroup = options.warmGroup ?? null;

  const isDisabled = (): boolean =>
    options.disabled !== undefined && readValue(options.disabled);

  const rawOpenDelay = (): number =>
    options.openDelay !== undefined ? readValue(options.openDelay) : preset.openDelay;

  const rawCloseDelay = (): number =>
    options.closeDelay !== undefined ? readValue(options.closeDelay) : preset.closeDelay;

  const rawFocusDelay = (): number =>
    options.focusDelay !== undefined ? readValue(options.focusDelay) : preset.focusDelay;

  const resolveDelay = (base: number): number => (warmGroup ? warmGroup.resolveDelay(base) : base);

  let activeBridge: { readonly doc: Document; readonly contains: (point: HoverPoint) => boolean } | undefined;
  let stopBridgeListener: (() => void) | undefined;

  const member: HoverWarmGroupMember = {
    close() {
      actor.send({ type: "CLOSE", reason: "warm-group" });
    },
  };

  function stopBridge(): void {
    stopBridgeListener?.();
    stopBridgeListener = undefined;
    activeBridge = undefined;
  }

  function startBridge(): void {
    stopBridgeListener?.();
    stopBridgeListener = undefined;
    const bridge = activeBridge;
    if (!bridge) return;
    const onPointerMove = (move: PointerEvent) => {
      if (move.pointerType === "touch") return;
      if (!bridge.contains({ x: move.clientX, y: move.clientY })) {
        actor.send({ type: "CORRIDOR_EXIT", closeDelay: rawCloseDelay() });
      }
    };
    bridge.doc.addEventListener("pointermove", onPointerMove);
    stopBridgeListener = () => bridge.doc.removeEventListener("pointermove", onPointerMove);
  }

  function containsActiveFocus(): boolean {
    const content = options.content?.();
    if (!content) return false;
    const activeElement = content.ownerDocument.activeElement;
    return activeElement !== null && content.contains(activeElement);
  }

  const actor = createActor(hoverIntentMachine, {
    input: {
      open(by) {
        const instant = warmGroup ? warmGroup.activate(member) : false;
        options.onOpen?.({ by, instant });
      },
      close(reason) {
        warmGroup?.deactivate(member);
        options.onClose?.({ reason });
      },
      canOpen: () => !isDisabled(),
      canCloseOnHover: () => !containsActiveFocus(),
      startBridge,
      stopBridge,
    },
  });
  actor.start();

  function isInsideRelated(relatedTarget: EventTarget | null | undefined): boolean {
    if (!(relatedTarget instanceof Node)) return false;
    const trigger = options.trigger?.();
    const content = options.content?.();
    return Boolean(trigger?.contains(relatedTarget) || content?.contains(relatedTarget));
  }

  function prepareCorridor(event: HoverPointerLeaveEvent | undefined): boolean {
    const snapshot = actor.getSnapshot();
    if (!snapshot.matches("open") || snapshot.context.opener !== "hover" || !event) {
      return false;
    }
    const trigger = options.trigger?.();
    const content = options.content?.();
    if (!trigger || !content) return false;
    const triggerRect = trigger.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();
    if (!hasArea(triggerRect) || !hasArea(contentRect)) return false;
    const contains = bridgeBetween(triggerRect, contentRect, corridorPadding);
    if (!contains({ x: event.clientX, y: event.clientY })) return false;
    activeBridge = { doc: content.ownerDocument, contains };
    return true;
  }

  function handlePointerLeave(
    type: "LEAVE_TRIGGER" | "LEAVE_CONTENT",
    event?: HoverPointerLeaveEvent,
  ): void {
    if (isTouchEvent(event)) return;
    if (isInsideRelated(event?.relatedTarget)) return;
    const inCorridor = prepareCorridor(event);
    actor.send({ type, inCorridor, closeDelay: rawCloseDelay() });
  }

  return {
    get state(): HoverIntentState {
      return actor.getSnapshot().value as HoverIntentState;
    },
    get isOpen(): boolean {
      const value = actor.getSnapshot().value;
      return value === "open" || value === "bridging" || value === "closing";
    },
    get opener(): HoverOpener | null {
      return actor.getSnapshot().context.opener;
    },
    /** Pointer entered the trigger. Ignores `pointerType === "touch"`. */
    enterTrigger(event?: HoverPointerEnterEvent): void {
      if (isTouchEvent(event)) return;
      actor.send({ type: "ENTER_TRIGGER", delay: resolveDelay(rawOpenDelay()) });
    },
    /** Pointer left the trigger. Ignores `pointerType === "touch"`. */
    leaveTrigger(event?: HoverPointerLeaveEvent): void {
      handlePointerLeave("LEAVE_TRIGGER", event);
    },
    /** Pointer entered the content. Ignores `pointerType === "touch"`. */
    enterContent(event?: HoverPointerEnterEvent): void {
      if (isTouchEvent(event)) return;
      actor.send({ type: "ENTER_CONTENT" });
    },
    /** Pointer left the content. Ignores `pointerType === "touch"`. */
    leaveContent(event?: HoverPointerLeaveEvent): void {
      handlePointerLeave("LEAVE_CONTENT", event);
    },
    /** Trigger or content received focus. Opens immediately by default (`focusDelay = 0`). */
    focus(): void {
      actor.send({ type: "FOCUS", delay: resolveDelay(rawFocusDelay()) });
    },
    /** Focus left trigger or content. Closes when focus-opened and focus moved outside both. */
    blur(event?: HoverFocusLeaveEvent): void {
      if (isInsideRelated(event?.relatedTarget)) return;
      actor.send({ type: "BLUR" });
    },
    /** Synchronizes controlled or external open state without firing `onOpen` / `onClose`. */
    syncOpen(open: boolean): void {
      const snapshot = actor.getSnapshot();
      const currentlyOpen =
        snapshot.matches("open") || snapshot.matches("bridging") || snapshot.matches("closing");
      if (open) {
        if (currentlyOpen) return;
        warmGroup?.activate(member);
        actor.send({ type: "SYNC_OPEN", opener: "external" });
        return;
      }
      if (snapshot.matches("idle")) return;
      if (currentlyOpen) warmGroup?.deactivate(member);
      actor.send({ type: "SYNC_CLOSE" });
    },
    /** Closes an open popup (`reason: "imperative"`) or cancels a pending open. */
    close(): void {
      actor.send({ type: "CLOSE", reason: "imperative" });
    },
    /** Cancels any pending open delay, close delay, or safe-corridor watch. */
    clear(): void {
      actor.send({ type: "CLEAR" });
    },
    /** Stops the state machine, removes listeners, cancels timers, and leaves the warm group. */
    dispose(): void {
      actor.send({ type: "SYNC_CLOSE" });
      stopBridge();
      actor.stop();
      warmGroup?.remove(member);
    },
  };
}

export type HoverIntent = ReturnType<typeof createHoverIntent>;

/* Shared hover intent for tooltips, hover cards and navigation menus: open and close delays,
   hover presets, a warm group (one open at a time, next opens at once within 400 ms), touch
   filtering, immediate focus opening, and safe-area pointer corridors.

   The delay presets, warm group window, convex-hull bridge and aiming-triangle safe area follow
   the design of ui-sdk's popup hover helpers (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/popups/{hover,bridge,safe-area,popup-hover-presets,popup-features}.ts,
   commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { createActor, createCallbackLogic, setup, types } from "xstate";

export interface HoverPoint {
  readonly x: number;
  readonly y: number;
}

export interface HoverRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface HoverRectTarget {
  getBoundingClientRect(): HoverRect;
}

export const HOVER_WARM_WINDOW_MS = 400;

export const SAFE_AREA_REST_MS = 300;

export const SAFE_AREA_EDGE_PADDING = 8;

export const HOVER_CORRIDOR_PADDING = 4;

export interface HoverPreset {
  readonly openDelay: number;
  readonly closeDelay: number;
  readonly focusDelay: number;
}

export type HoverPresetName = "tooltip" | "hoverCard";

export const TOOLTIP_HOVER_PRESET: HoverPreset = {
  openDelay: 600,
  closeDelay: 0,
  focusDelay: 0,
};

export const HOVER_CARD_HOVER_PRESET: HoverPreset = {
  openDelay: 600,
  closeDelay: 300,
  focusDelay: 0,
};

export const HOVER_PRESETS: Readonly<Record<HoverPresetName, HoverPreset>> = {
  tooltip: TOOLTIP_HOVER_PRESET,
  hoverCard: HOVER_CARD_HOVER_PRESET,
};

type MaybeGetter<Value> = Value | (() => Value);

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

export type SafeAreaAxis = "x" | "y";

export interface SafeAreaOptions {
  readonly restTimeout?: number;
  readonly edgePadding?: number;
}

interface SafeAreaContext {
  readonly restTimeout: number;
  readonly edgePadding: number;
  readonly apex: HoverPoint | null;
  readonly target: HoverRectTarget | null;
  readonly axis: SafeAreaAxis;
  readonly last: HoverPoint | null;
  readonly onRest: (() => void) | null;
}

function isInsideSafeTriangle(context: SafeAreaContext, point: HoverPoint): boolean {
  const { apex, target, axis, last, edgePadding } = context;
  if (!apex || !target) return false;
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
  return inside && progressing;
}

function moveInSafeArea(
  context: SafeAreaContext,
  event: { readonly point: HoverPoint; readonly onRest: () => void },
  reenter: boolean,
) {
  if (!isInsideSafeTriangle(context, event.point)) {
    return {
      target: "inactive" as const,
      context: { ...context, apex: null, target: null, last: null, onRest: null },
    };
  }
  return {
    target: "tracking" as const,
    ...(reenter ? { reenter: true as const } : {}),
    context: { ...context, last: event.point, onRest: event.onRest },
  };
}

const safeAreaMachine = setup({
  schemas: {
    input: types<{ readonly restTimeout: number; readonly edgePadding: number }>(),
    context: types<SafeAreaContext>(),
    events: {
      START: types<{ readonly point: HoverPoint; readonly popup: HoverRectTarget; readonly along: SafeAreaAxis }>(),
      MOVE: types<{ readonly point: HoverPoint; readonly onRest: () => void }>(),
      STOP: types<{}>(),
    },
  },
  delays: {
    restTimeout: ({ context }) => context.restTimeout,
  },
  actions: {
    notifyRest: ({ context }: { context: SafeAreaContext }) => {
      context.onRest?.();
    },
  },
}).createMachine({
  id: "safeArea" as const,
  initial: "inactive",
  context: ({ input }) => ({
    restTimeout: input.restTimeout,
    edgePadding: input.edgePadding,
    apex: null,
    target: null,
    axis: "x",
    last: null,
    onRest: null,
  }),
  on: {
    START: ({ context, event }) => ({
      target: ".armed",
      context: {
        ...context,
        apex: event.point,
        last: event.point,
        target: event.popup,
        axis: event.along,
        onRest: null,
      },
    }),
    STOP: ({ context }) => ({
      target: ".inactive",
      context: { ...context, apex: null, target: null, last: null, onRest: null },
    }),
  },
  states: {
    inactive: {},
    armed: {
      on: {
        MOVE: ({ context, event }) => moveInSafeArea(context, event, false),
      },
    },
    tracking: {
      after: {
        restTimeout: (args, enq) => {
          enq(args.actions.notifyRest, args);
          return {
            target: "inactive",
            context: { ...args.context, apex: null, target: null, last: null, onRest: null },
          };
        },
      },
      on: {
        MOVE: ({ context, event }) => moveInSafeArea(context, event, true),
      },
    },
  },
});

export function createSafeArea(options?: SafeAreaOptions) {
  const actor = createActor(safeAreaMachine, {
    input: {
      restTimeout: options?.restTimeout ?? SAFE_AREA_REST_MS,
      edgePadding: options?.edgePadding ?? SAFE_AREA_EDGE_PADDING,
    },
  });
  actor.start();

  const isActive = (): boolean => {
    const snapshot = actor.getSnapshot();
    return snapshot.matches("armed") || snapshot.matches("tracking");
  };

  return {
    start(point: HoverPoint, popup: HoverRectTarget, along: SafeAreaAxis = "x"): void {
      actor.send({ type: "START", point, popup, along });
    },
    stop(): void {
      actor.send({ type: "STOP" });
    },
    active: isActive,
    contains(point: HoverPoint, onRest: () => void): boolean {
      if (!isActive()) return false;
      actor.send({ type: "MOVE", point, onRest });
      return actor.getSnapshot().matches("tracking");
    },
  };
}

export type SafeArea = ReturnType<typeof createSafeArea>;

export interface HoverWarmGroupMember {
  close(): void;
}

export interface HoverWarmGroupOptions {
  readonly windowMs?: number | undefined;
  readonly now?: (() => number) | undefined;
}

interface WarmGroupContext {
  readonly member: HoverWarmGroupMember | null;
  readonly closedAt: number | null;
}

const warmGroupMachine = setup({
  schemas: {
    context: types<WarmGroupContext>(),
    events: {
      ACTIVATE: types<{ readonly member: HoverWarmGroupMember }>(),
      DEACTIVATE: types<{ readonly member: HoverWarmGroupMember; readonly at: number }>(),
      REMOVE: types<{ readonly member: HoverWarmGroupMember }>(),
      RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "hoverWarmGroup" as const,
  initial: "cold",
  context: () => ({ member: null, closedAt: null }),
  on: {
    ACTIVATE: ({ event }) => ({
      target: ".active",
      context: { member: event.member, closedAt: null },
    }),
    RESET: () => ({
      target: ".cold",
      context: { member: null, closedAt: null },
    }),
    DEACTIVATE: () => ({}),
    REMOVE: () => ({}),
  },
  states: {
    cold: {},
    active: {
      on: {
        DEACTIVATE: ({ context, event }) =>
          context.member === event.member
            ? { target: "cooldown", context: { member: null, closedAt: event.at } }
            : {},
        REMOVE: ({ context, event }) =>
          context.member === event.member
            ? { target: "cold", context: { member: null, closedAt: null } }
            : {},
      },
    },
    cooldown: {},
  },
});

declare const HOVER_WARM_GROUP_BRAND: unique symbol;

/** Opaque warm-group handle shared across tooltips to coordinate instant switching. */
export interface HoverWarmGroup {
  readonly [HOVER_WARM_GROUP_BRAND]: true;
}

interface HoverWarmGroupInternal {
  readonly isWarm: () => boolean;
  readonly resolveDelay: (delay: number) => number;
  readonly activate: (member: HoverWarmGroupMember) => boolean;
  readonly deactivate: (member: HoverWarmGroupMember) => void;
  readonly remove: (member: HoverWarmGroupMember) => void;
  readonly reset: () => void;
}

const WARM_GROUP_INTERNALS = new WeakMap<HoverWarmGroup, HoverWarmGroupInternal>();

export function resetHoverWarmGroup(group: HoverWarmGroup): void {
  WARM_GROUP_INTERNALS.get(group)?.reset();
}

export function createHoverWarmGroup(options?: HoverWarmGroupOptions): HoverWarmGroup {
  const windowMs = options?.windowMs ?? HOVER_WARM_WINDOW_MS;
  const now = options?.now ?? (() => performance.now());
  let actor: ReturnType<typeof createActor<typeof warmGroupMachine>> | undefined;

  const ensureActor = () => {
    if (actor === undefined) {
      actor = createActor(warmGroupMachine);
      actor.start();
    }
    return actor;
  };

  const isWarm = (): boolean => {
    if (actor === undefined) return false;
    const snapshot = actor.getSnapshot();
    if (snapshot.matches("active")) return true;
    return (
      snapshot.matches("cooldown") &&
      snapshot.context.closedAt !== null &&
      now() - snapshot.context.closedAt < windowMs
    );
  };

  const internal: HoverWarmGroupInternal = {
    isWarm,
    resolveDelay: (delay: number): number => (isWarm() ? 0 : delay),
    activate(member: HoverWarmGroupMember): boolean {
      const warm = isWarm();
      const current = ensureActor();
      const snapshot = current.getSnapshot();
      const previous = snapshot.matches("active") ? snapshot.context.member : null;
      current.send({ type: "ACTIVATE", member });
      if (previous !== null && previous !== member) {
        previous.close();
      }
      return warm;
    },
    deactivate(member: HoverWarmGroupMember): void {
      actor?.send({ type: "DEACTIVATE", member, at: now() });
    },
    remove(member: HoverWarmGroupMember): void {
      actor?.send({ type: "REMOVE", member });
    },
    reset(): void {
      actor?.send({ type: "RESET" });
    },
  };

  const handle = Object.freeze({}) as HoverWarmGroup;
  WARM_GROUP_INTERNALS.set(handle, internal);
  return handle;
}

export const defaultHoverWarmGroup: HoverWarmGroup = /* @__PURE__ */ createHoverWarmGroup();

export type HoverOpener = "hover" | "focus" | "external";

export type HoverIntentState = "idle" | "opening" | "open" | "bridging" | "closing";

export interface HoverOpenDetails {
  readonly by: Exclude<HoverOpener, "external">;
  readonly instant: boolean;
}

export interface HoverCloseDetails {
  readonly reason: "hover-leave" | "focus-leave" | "warm-group" | "imperative";
}

interface ActiveCorridor {
  readonly doc: Document;
  readonly contains: (point: HoverPoint) => boolean;
}

interface HoverIntentMachineInput {
  readonly open: (by: Exclude<HoverOpener, "external">) => void;
  readonly close: (reason: HoverCloseDetails["reason"]) => void;
  readonly syncWarmOpen?: () => void;
  readonly syncWarmClose?: () => void;
  readonly canOpen: () => boolean;
  readonly canCloseOnHover: () => boolean;
  readonly createBridge?: (point: HoverPoint) => ActiveCorridor | null;
  readonly readCloseDelay?: () => number;
}

interface HoverIntentMachineContext {
  readonly input: HoverIntentMachineInput;
  readonly opener: HoverOpener | null;
  readonly pendingOpener: Exclude<HoverOpener, "external"> | null;
  readonly openDelay: number;
  readonly closeDelay: number;
  readonly bridge: ActiveCorridor | null;
}

type HoverIntentMachineEvent =
  | { readonly type: "ENTER_TRIGGER"; readonly delay: number }
  | { readonly type: "LEAVE_TRIGGER"; readonly point?: HoverPoint | undefined; readonly closeDelay: number }
  | { readonly type: "ENTER_CONTENT" }
  | { readonly type: "LEAVE_CONTENT"; readonly point?: HoverPoint | undefined; readonly closeDelay: number }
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

const watchCorridorActor = createCallbackLogic<
  { type: never },
  { readonly bridge: ActiveCorridor | null; readonly readCloseDelay: () => number }
>(({ input, sendBack }) => {
  const { bridge, readCloseDelay } = input;
  if (!bridge) return;
  const onPointerMove = (move: PointerEvent) => {
    if (move.pointerType === "touch") return;
    if (!bridge.contains({ x: move.clientX, y: move.clientY })) {
      sendBack({ type: "CORRIDOR_EXIT", closeDelay: readCloseDelay() });
    }
  };
  bridge.doc.addEventListener("pointermove", onPointerMove);
  return () => bridge.doc.removeEventListener("pointermove", onPointerMove);
});

function leaveWhileOpen(
  context: HoverIntentMachineContext,
  event: { readonly point?: HoverPoint | undefined; readonly closeDelay: number },
  closeHoverLeave: () => void,
) {
  if (context.opener !== "hover" || !context.input.canCloseOnHover()) return {};
  const bridge = event.point ? (context.input.createBridge?.(event.point) ?? null) : null;
  if (bridge !== null) {
    return { target: "bridging" as const, context: { ...context, closeDelay: event.closeDelay, bridge } };
  }
  if (event.closeDelay <= 0) {
    closeHoverLeave();
    return { target: "idle" as const, context: { ...context, opener: null, closeDelay: 0, bridge: null } };
  }
  return { target: "closing" as const, context: { ...context, closeDelay: event.closeDelay, bridge: null } };
}

const hoverIntentMachine = setup({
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
  actors: {
    watchCorridor: watchCorridorActor,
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
    syncWarmOpen: ({ context }: { context: HoverIntentMachineContext }) => context.input.syncWarmOpen?.(),
    syncWarmClose: ({ context }: { context: HoverIntentMachineContext }) => context.input.syncWarmClose?.(),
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
    bridge: null,
  }),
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
        SYNC_OPEN: (args, enq) => {
          enq(args.actions.syncWarmOpen, args);
          return {
            target: "open",
            context: { ...args.context, opener: args.event.opener ?? "external", pendingOpener: null, openDelay: 0 },
          };
        },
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
        SYNC_OPEN: (args, enq) => {
          enq(args.actions.syncWarmOpen, args);
          return {
            target: "open",
            context: { ...args.context, opener: args.event.opener ?? "external", pendingOpener: null, openDelay: 0 },
          };
        },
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
        SYNC_OPEN: () => ({}),
        FOCUS: ({ context }) =>
          context.opener === "hover" ? { context: { ...context, opener: "focus" } } : {},
        LEAVE_TRIGGER: (args, enq) =>
          leaveWhileOpen(args.context, args.event, () => enq(args.actions.closeHoverLeave, args)),
        LEAVE_CONTENT: (args, enq) =>
          leaveWhileOpen(args.context, args.event, () => enq(args.actions.closeHoverLeave, args)),
        BLUR: (args, enq) => {
          if (args.context.opener !== "focus") return {};
          enq(args.actions.closeFocusLeave, args);
          return { target: "idle", context: { ...args.context, opener: null, bridge: null } };
        },
        CLOSE: (args, enq) => {
          enq(args.actions.closeWithReason, args);
          return { target: "idle", context: { ...args.context, opener: null, bridge: null } };
        },
        SYNC_CLOSE: (args, enq) => {
          enq(args.actions.syncWarmClose, args);
          return { target: "idle", context: { ...args.context, opener: null, bridge: null } };
        },
      },
    },
    bridging: {
      invoke: {
        src: "watchCorridor",
        input: ({ context }) => ({
          bridge: context.bridge,
          readCloseDelay: () => context.input.readCloseDelay?.() ?? context.closeDelay,
        }),
      },
      on: {
        ENTER_TRIGGER: ({ context }) => ({ target: "open", context: { ...context, bridge: null } }),
        ENTER_CONTENT: ({ context }) => ({ target: "open", context: { ...context, bridge: null } }),
        FOCUS: ({ context }) => ({ target: "open", context: { ...context, opener: "focus", bridge: null } }),
        CORRIDOR_EXIT: (args, enq) => {
          if (!args.context.input.canCloseOnHover()) {
            return { target: "open", context: { ...args.context, closeDelay: 0, bridge: null } };
          }
          if (args.event.closeDelay <= 0) {
            enq(args.actions.closeHoverLeave, args);
            return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0, bridge: null } };
          }
          return { target: "closing", context: { ...args.context, closeDelay: args.event.closeDelay, bridge: null } };
        },
        CLOSE: (args, enq) => {
          enq(args.actions.closeWithReason, args);
          return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0, bridge: null } };
        },
        SYNC_CLOSE: (args, enq) => {
          enq(args.actions.syncWarmClose, args);
          return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0, bridge: null } };
        },
        CLEAR: ({ context }) => ({ target: "open", context: { ...context, bridge: null } }),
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
        SYNC_CLOSE: (args, enq) => {
          enq(args.actions.syncWarmClose, args);
          return { target: "idle", context: { ...args.context, opener: null, closeDelay: 0 } };
        },
        CLEAR: ({ context }) => ({ target: "open", context: { ...context, closeDelay: 0 } }),
      },
    },
  },
});

export interface HoverIntentOptions {
  readonly preset?: HoverPresetName | HoverPreset;
  readonly openDelay?: MaybeGetter<number>;
  readonly closeDelay?: MaybeGetter<number>;
  readonly focusDelay?: MaybeGetter<number>;
  readonly trigger?: () => HTMLElement | null | undefined;
  readonly content?: () => HTMLElement | null | undefined;
  readonly warmGroup?: HoverWarmGroup | null;
  readonly corridorPadding?: number;
  readonly disabled?: MaybeGetter<boolean>;
  readonly onOpen?: (details: HoverOpenDetails) => void;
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

export function createHoverIntent(options: HoverIntentOptions = {}) {
  const preset = resolvePreset(options.preset);
  const corridorPadding = options.corridorPadding ?? HOVER_CORRIDOR_PADDING;
  const warmGroup = options.warmGroup ? (WARM_GROUP_INTERNALS.get(options.warmGroup) ?? null) : null;

  const isDisabled = (): boolean =>
    options.disabled !== undefined && readValue(options.disabled);

  const rawOpenDelay = (): number =>
    options.openDelay !== undefined ? readValue(options.openDelay) : preset.openDelay;

  const rawCloseDelay = (): number =>
    options.closeDelay !== undefined ? readValue(options.closeDelay) : preset.closeDelay;

  const rawFocusDelay = (): number =>
    options.focusDelay !== undefined ? readValue(options.focusDelay) : preset.focusDelay;

  const resolveDelay = (base: number): number => (warmGroup ? warmGroup.resolveDelay(base) : base);

  const member: HoverWarmGroupMember = {
    close() {
      actor.send({ type: "CLOSE", reason: "warm-group" });
    },
  };

  function containsActiveFocus(): boolean {
    const content = options.content?.();
    if (!content) return false;
    const activeElement = content.ownerDocument.activeElement;
    return activeElement !== null && content.contains(activeElement);
  }

  function createBridge(point: HoverPoint): ActiveCorridor | null {
    const trigger = options.trigger?.();
    const content = options.content?.();
    if (!trigger || !content) return null;
    const triggerRect = trigger.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();
    if (!hasArea(triggerRect) || !hasArea(contentRect)) return null;
    const contains = bridgeBetween(triggerRect, contentRect, corridorPadding);
    if (!contains(point)) return null;
    return { doc: content.ownerDocument, contains };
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
      syncWarmOpen() {
        warmGroup?.activate(member);
      },
      syncWarmClose() {
        warmGroup?.deactivate(member);
      },
      canOpen: () => !isDisabled(),
      canCloseOnHover: () => !containsActiveFocus(),
      createBridge,
      readCloseDelay: rawCloseDelay,
    },
  });
  actor.start();

  function isInsideRelated(relatedTarget: EventTarget | null | undefined): boolean {
    if (!(relatedTarget instanceof Node)) return false;
    const trigger = options.trigger?.();
    const content = options.content?.();
    return Boolean(trigger?.contains(relatedTarget) || content?.contains(relatedTarget));
  }

  function handlePointerLeave(
    type: "LEAVE_TRIGGER" | "LEAVE_CONTENT",
    event?: HoverPointerLeaveEvent,
  ): void {
    if (isTouchEvent(event)) return;
    if (isInsideRelated(event?.relatedTarget)) return;
    const point = event ? { x: event.clientX, y: event.clientY } : undefined;
    actor.send({ type, point, closeDelay: rawCloseDelay() });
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
    enterTrigger(event?: HoverPointerEnterEvent): void {
      if (isTouchEvent(event)) return;
      actor.send({ type: "ENTER_TRIGGER", delay: resolveDelay(rawOpenDelay()) });
    },
    leaveTrigger(event?: HoverPointerLeaveEvent): void {
      handlePointerLeave("LEAVE_TRIGGER", event);
    },
    enterContent(event?: HoverPointerEnterEvent): void {
      if (isTouchEvent(event)) return;
      actor.send({ type: "ENTER_CONTENT" });
    },
    leaveContent(event?: HoverPointerLeaveEvent): void {
      handlePointerLeave("LEAVE_CONTENT", event);
    },
    focus(): void {
      actor.send({ type: "FOCUS", delay: resolveDelay(rawFocusDelay()) });
    },
    blur(event?: HoverFocusLeaveEvent): void {
      if (isInsideRelated(event?.relatedTarget)) return;
      actor.send({ type: "BLUR" });
    },
    syncOpen(open: boolean): void {
      actor.send(open ? { type: "SYNC_OPEN", opener: "external" } : { type: "SYNC_CLOSE" });
    },
    close(): void {
      actor.send({ type: "CLOSE", reason: "imperative" });
    },
    clear(): void {
      actor.send({ type: "CLEAR" });
    },
    dispose(): void {
      actor.stop();
      warmGroup?.remove(member);
    },
  };
}

export type HoverIntent = ReturnType<typeof createHoverIntent>;

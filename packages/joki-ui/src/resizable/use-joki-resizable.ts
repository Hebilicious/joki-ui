// Vue Vapor composable for JokiResizable: bridges resizableMachine, pure layout solver,
// autoSaveId persistence, controlled owner-commit wait, per-part reactive isolation, and DOM bindings.
//
// Behavioral design follows ui-sdk's resizable primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/resizable/resizable-api.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

import { computed, onBeforeUnmount, shallowRef, watch, type ShallowRef } from "vue";
import { createActor, setup, types } from "xstate";
import { watchFieldsetDisabled } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isRightToLeft } from "../shared/roving-focus.js";
import {
  attachResizableController,
  type HandleValue,
  type ResizableChangeOptions,
  type ResizableController,
  type ResizableFamily,
  type ResizableHandleEntry,
  type ResizableLayoutChangeDetails,
  type ResizableLayoutChangeReason,
  type ResizableLayoutCommitDetails,
  type ResizableOrientation,
  type ResizablePanelEntry,
} from "./resizable-context.js";
import { createResizableDom } from "./resizable-dom.js";
import {
  allHandleBounds,
  carryLayout,
  constraintsOf,
  endDelta,
  fitLayout,
  homeDelta,
  initialLayout,
  isAbsolute,
  isCollapsed,
  keyDelta,
  resizeAt,
  resizePanel,
  sameLayout,
  sameSize,
  toggleTarget,
  toPercent,
  type PanelConstraints,
  type PanelSizes,
  type ResizableSize,
} from "./resizable-layout.js";
import { resizableMachine } from "./resizable-machine.js";
import { loadLayout, saveLayout, type ResizableStorage } from "./resizable-storage.js";

export interface UseJokiResizableOptions {
  readonly modelValue: () => readonly number[] | undefined;
  readonly defaultLayout: () => readonly number[] | undefined;
  readonly orientation: () => ResizableOrientation;
  readonly disabled: () => boolean;
  readonly step: () => number;
  readonly largeStep: () => number;
  readonly autoSaveId: () => string | undefined;
  readonly storage: () => ResizableStorage | undefined;
  readonly controller: () => ResizableController | undefined;
  readonly onUpdateModelValue: (layout: number[]) => void;
  readonly onLayoutChange: (layout: number[], details: ResizableLayoutChangeDetails) => void;
  readonly onLayoutCommit: (layout: number[], details: ResizableLayoutCommitDetails) => void;
  readonly onDraggingChange: (dragging: boolean) => void;
}

function remSize(): number {
  if (typeof document === "undefined") return 16;
  return Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

function sameRecord(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

function sameConstraints(a: readonly PanelConstraints[], b: readonly PanelConstraints[]): boolean {
  return (
    a.length === b.length &&
    a.every((panel, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        sameSize(panel.min, other.min) &&
        sameSize(panel.max, other.max) &&
        sameSize(panel.collapsed, other.collapsed) &&
        panel.collapsible === other.collapsible &&
        panel.initial === other.initial
      );
    })
  );
}

function sameHandleValue(a: HandleValue, b: HandleValue): boolean {
  return (
    a.panel === b.panel &&
    sameSize(a.now, b.now) &&
    sameSize(a.min, b.min) &&
    sameSize(a.max, b.max) &&
    a.disabled === b.disabled
  );
}

interface ControlledCommitContext {
  readonly requested: number[] | null;
  readonly accepted: number[] | null;
  readonly pending: {
    readonly start: readonly number[];
    readonly reason: ResizableLayoutChangeReason;
    readonly event: Event | undefined;
  } | null;
  readonly onCommit: (
    start: readonly number[],
    layout: readonly number[],
    reason: ResizableLayoutChangeReason,
    event?: Event,
  ) => void;
}

const CLEARED_COMMIT = {
  requested: null,
  accepted: null,
  pending: null,
} as const;

interface CommitPayload {
  readonly start: readonly number[];
  readonly layout: readonly number[];
  readonly reason: ResizableLayoutChangeReason;
  readonly event: Event | undefined;
}

const controlledCommitMachine = setup({
  schemas: {
    input: types<{
      readonly onCommit: ControlledCommitContext["onCommit"];
    }>(),
    context: types<ControlledCommitContext>(),
    events: {
      REQUEST: types<{ readonly layout: number[] }>(),
      OWNER_UPDATE: types<{ readonly layout: number[] }>(),
      COMPLETE: types<{
        readonly start: readonly number[];
        readonly applied: readonly number[];
        readonly reason: ResizableLayoutChangeReason;
        readonly event?: Event | undefined;
      }>(),
      RESET: types<{}>(),
    },
  },
  actions: {
    emitCommit: ({ context }: { context: ControlledCommitContext }, payload: CommitPayload) => {
      context.onCommit(payload.start, payload.layout, payload.reason, payload.event);
    },
  },
}).createMachine({
  id: "resizableControlledCommit" as const,
  initial: "idle",
  context: ({ input }) => ({
    ...CLEARED_COMMIT,
    onCommit: input.onCommit,
  }),
  on: {
    RESET: ({ context }) => ({
      target: ".idle",
      context: { ...context, ...CLEARED_COMMIT },
    }),
  },
  states: {
    idle: {
      on: {
        REQUEST: ({ context, event }) => ({
          target: "requested",
          context: { ...context, requested: event.layout, accepted: null, pending: null },
        }),
      },
    },
    requested: {
      on: {
        REQUEST: ({ context, event }) => ({
          context: { ...context, requested: event.layout },
        }),
        OWNER_UPDATE: ({ context, event }) => {
          if (context.requested !== null && sameLayout(event.layout, context.requested)) {
            return {
              target: "accepted",
              context: { ...context, requested: null, accepted: event.layout },
            };
          }
          return {
            target: "superseded",
            context: { ...context, ...CLEARED_COMMIT },
          };
        },
        COMPLETE: (args, enq) => {
          const { context, event } = args;
          if (context.requested !== null && sameLayout(event.applied, context.requested)) {
            enq(args.actions.emitCommit, args, {
              start: event.start,
              layout: event.applied,
              reason: event.reason,
              event: event.event,
            });
            return {
              target: "idle",
              context: { ...context, ...CLEARED_COMMIT },
            };
          }
          return {
            target: "awaitingOwner",
            context: {
              ...context,
              pending: { start: event.start, reason: event.reason, event: event.event },
            },
          };
        },
      },
    },
    accepted: {
      on: {
        REQUEST: ({ context, event }) => ({
          target: "requested",
          context: { ...context, requested: event.layout, accepted: null, pending: null },
        }),
        OWNER_UPDATE: ({ context, event }) => {
          if (context.accepted !== null && sameLayout(event.layout, context.accepted)) {
            return {};
          }
          return {
            target: "superseded",
            context: { ...context, ...CLEARED_COMMIT },
          };
        },
        COMPLETE: (args, enq) => {
          const { context, event } = args;
          if (context.accepted !== null) {
            enq(args.actions.emitCommit, args, {
              start: event.start,
              layout: context.accepted,
              reason: event.reason,
              event: event.event,
            });
          }
          return {
            target: "idle",
            context: { ...context, ...CLEARED_COMMIT },
          };
        },
      },
    },
    superseded: {
      on: {
        REQUEST: ({ context, event }) => ({
          target: "requested",
          context: { ...context, requested: event.layout, accepted: null, pending: null },
        }),
        COMPLETE: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_COMMIT },
        }),
      },
    },
    awaitingOwner: {
      after: {
        100: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_COMMIT },
        }),
      },
      on: {
        REQUEST: ({ context, event }) => ({
          target: "requested",
          context: { ...context, requested: event.layout, accepted: null, pending: null },
        }),
        OWNER_UPDATE: (args, enq) => {
          const { context, event } = args;
          if (
            context.requested !== null &&
            context.pending !== null &&
            sameLayout(event.layout, context.requested)
          ) {
            enq(args.actions.emitCommit, args, {
              start: context.pending.start,
              layout: event.layout,
              reason: context.pending.reason,
              event: context.pending.event,
            });
          }
          return {
            target: "idle",
            context: { ...context, ...CLEARED_COMMIT },
          };
        },
      },
    },
  },
});

export function useJokiResizable(options: UseJokiResizableOptions): ResizableFamily {
  const rootEl = shallowRef<HTMLElement | null>(null);
  const formDisabled = shallowRef(false);
  const layoutRef = shallowRef<number[]>([]);
  const idsRef = shallowRef<string[]>([]);
  const constraintsRef = shallowRef<PanelConstraints[]>([]);
  const handlesRef = shallowRef<Record<string, number>>({});

  let space = 0;
  let panelSizes: PanelSizes[] = [];
  let stopped = false;

  const expandedSizes = new Map<string, number>();
  const initializedPanels = new Set<string>();
  const panelSizeRefs = new Map<string, ShallowRef<number>>();
  const panelCollapsedRefs = new Map<string, ShallowRef<boolean>>();
  const panelCollapsedZeroRefs = new Map<string, ShallowRef<boolean>>();
  const handleValueRefs = new Map<string, ShallowRef<HandleValue | null>>();
  const handleDraggingRefs = new Map<string, ShallowRef<boolean>>();
  const handleHoveringRefs = new Map<string, ShallowRef<boolean>>();

  const actor = createActor(resizableMachine);
  const snapshot = shallowRef(actor.getSnapshot());
  let prevDraggingKey: string | null = null;
  let prevHoveringKey: string | null = null;

  function ensureRef<T>(map: Map<string, ShallowRef<T>>, key: string, initial: T): ShallowRef<T> {
    let ref = map.get(key);
    if (ref === undefined) {
      ref = shallowRef(initial);
      map.set(key, ref);
    }
    return ref;
  }

  function syncInteractionRefs(nextDraggingKey: string | null, nextHoveringKey: string | null): void {
    if (nextDraggingKey !== prevDraggingKey) {
      const oldKey = prevDraggingKey;
      prevDraggingKey = nextDraggingKey;
      if (oldKey !== null) {
        const ref = handleDraggingRefs.get(oldKey);
        if (ref !== undefined) ref.value = false;
        dom.handleEntries.get(oldKey)?.onDraggingChange(false);
      }
      if (nextDraggingKey !== null) {
        ensureRef(handleDraggingRefs, nextDraggingKey, false).value = true;
        dom.handleEntries.get(nextDraggingKey)?.onDraggingChange(true);
      }
      if ((oldKey !== null) !== (nextDraggingKey !== null)) {
        options.onDraggingChange(nextDraggingKey !== null);
      }
    }
    if (nextHoveringKey !== prevHoveringKey) {
      const oldHover = prevHoveringKey;
      prevHoveringKey = nextHoveringKey;
      if (oldHover !== null) {
        const ref = handleHoveringRefs.get(oldHover);
        if (ref !== undefined) ref.value = false;
      }
      if (nextHoveringKey !== null) {
        ensureRef(handleHoveringRefs, nextHoveringKey, false).value = true;
      }
    }
  }

  actor.subscribe((next) => {
    snapshot.value = next;
    const nextDragging = next.matches("dragging") ? next.context.activeHandleKey : null;
    syncInteractionRefs(nextDragging, next.context.hoveringHandleKey);
  });
  actor.start();

  const commitActor = createActor(controlledCommitMachine, {
    input: {
      onCommit: (start, layout, reason, event) => finish(start, layout, reason, event),
    },
  });
  commitActor.start();

  const orientation = computed<ResizableOrientation>(() =>
    options.orientation() === "vertical" ? "vertical" : "horizontal",
  );
  const isDisabled = computed(() => options.disabled() || formDisabled.value);
  const isDragging = computed(() => snapshot.value.matches("dragging"));

  const vertical = () => orientation.value === "vertical";
  const current = (): readonly number[] => {
    const snap = commitActor.getSnapshot();
    return snap.matches("requested") && snap.context.requested !== null ? snap.context.requested : layoutRef.value;
  };

  function handleDisabled(key: string): boolean {
    return isDisabled.value || Boolean(dom.handleEntries.get(key)?.disabled());
  }

  function locked(): boolean[] {
    const result: boolean[] = [];
    for (const [key, index] of Object.entries(handlesRef.value)) {
      if (dom.handleEntries.get(key)?.disabled()) {
        result[index] = true;
      }
    }
    return result;
  }

  function handleIndex(key: string): number | null {
    const index = handlesRef.value[key];
    return index === undefined || index < 0 || index >= idsRef.value.length - 1 ? null : index;
  }

  function indexOf(panel: string | number): number {
    return typeof panel === "number" ? panel : idsRef.value.indexOf(panel);
  }

  function syncOutputs(emitCollapseEvents: boolean): void {
    const layout = layoutRef.value;
    const ids = idsRef.value;
    const constraints = constraintsRef.value;
    const handles = handlesRef.value;
    const lockedHandles = locked();

    for (let index = 0; index < ids.length; index++) {
      const id = ids[index]!;
      const size = layout[index];
      if (size === undefined) continue;
      const panel = constraints[index];
      const collapsed = panel !== undefined && isCollapsed(panel, size);
      const collapsedZero = collapsed && sameSize(size, 0);

      const entry = dom.panelEntries.get(id);
      const sizeRef = ensureRef(panelSizeRefs, id, size);
      const collapsedRef = ensureRef(panelCollapsedRefs, id, collapsed);
      const collapsedZeroRef = ensureRef(panelCollapsedZeroRefs, id, collapsedZero);
      const wasInitialized = initializedPanels.has(id);
      const wasCollapsed = collapsedRef.value;

      if (!wasInitialized || !sameSize(sizeRef.value, size)) {
        sizeRef.value = size;
        entry?.syncDom(size);
      }
      if (collapsedRef.value !== collapsed) {
        collapsedRef.value = collapsed;
      }
      if (collapsedZeroRef.value !== collapsedZero) {
        collapsedZeroRef.value = collapsedZero;
      }
      if (emitCollapseEvents && wasInitialized && wasCollapsed !== collapsed) {
        if (collapsed) entry?.onCollapse(size);
        else entry?.onExpand(size);
      }
      initializedPanels.add(id);
    }

    const bounds = layout.length === constraints.length ? allHandleBounds(layout, constraints, lockedHandles) : [];
    for (const [key, index] of Object.entries(handles)) {
      const range = bounds[index];
      const panelId = ids[index];
      const now = layout[index];
      const ref = ensureRef<HandleValue | null>(handleValueRefs, key, null);
      if (range === undefined || panelId === undefined || now === undefined) {
        if (ref.value !== null) ref.value = null;
        continue;
      }
      const nextValue: HandleValue = {
        panel: panelId,
        now,
        min: range.min,
        max: range.max,
        disabled: Boolean(lockedHandles[index]),
      };
      if (ref.value === null || !sameHandleValue(ref.value, nextValue)) {
        ref.value = nextValue;
      }
    }
  }

  function applyLayout(next: number[], emitCollapseEvents: boolean): void {
    layoutRef.value = next;
    syncOutputs(emitCollapseEvents);
  }

  function rememberCollapsed(previous: readonly number[], next: readonly number[]): void {
    const ids = idsRef.value;
    const constraints = constraintsRef.value;
    const dragBase = snapshot.value.matches("dragging") ? snapshot.value.context.startLayout : null;
    for (let index = 0; index < next.length; index++) {
      const panel = constraints[index];
      const id = ids[index];
      const nextSize = next[index];
      const prevSize = previous[index];
      if (
        panel === undefined ||
        id === undefined ||
        nextSize === undefined ||
        prevSize === undefined ||
        !isCollapsed(panel, nextSize) ||
        isCollapsed(panel, prevSize)
      ) {
        continue;
      }
      const baseSize = dragBase?.[index];
      const before = baseSize !== undefined && !isCollapsed(panel, baseSize) ? baseSize : prevSize;
      expandedSizes.set(id, before);
    }
  }

  function request(next: readonly number[], reason: ResizableLayoutChangeReason, event?: Event): boolean {
    const previous = current();
    if (sameLayout(next, previous)) return false;
    const nextCopy = next.slice();
    let canceled = false;
    const details: ResizableLayoutChangeDetails = {
      reason,
      event,
      get canceled() {
        return canceled;
      },
      cancel() {
        canceled = true;
      },
    };
    options.onLayoutChange(nextCopy, details);
    if (canceled) return false;
    rememberCollapsed(previous, nextCopy);
    if (options.modelValue() === undefined) {
      applyLayout(nextCopy, true);
    } else {
      commitActor.send({ type: "REQUEST", layout: nextCopy });
    }
    options.onUpdateModelValue(nextCopy);
    return true;
  }

  function finish(
    start: readonly number[],
    layout: readonly number[],
    reason: ResizableLayoutChangeReason,
    event?: Event,
  ): void {
    if (sameLayout(start, layout)) return;
    const autoSaveId = options.autoSaveId();
    if (autoSaveId !== undefined) {
      saveLayout(autoSaveId, idsRef.value, layout, options.storage());
    }
    options.onLayoutCommit(layout.slice(), { reason, event });
  }

  function complete(start: readonly number[], reason: ResizableLayoutChangeReason, event?: Event): void {
    if (options.modelValue() === undefined) {
      finish(start, layoutRef.value, reason, event);
      return;
    }
    commitActor.send({
      type: "COMPLETE",
      start,
      applied: layoutRef.value,
      reason,
      event,
    });
  }

  function commitNow(next: readonly number[], reason: ResizableLayoutChangeReason, event?: Event): boolean {
    const start = current().slice();
    if (!request(next, reason, event)) return false;
    complete(start, reason, event);
    return true;
  }

  function resolveStartLayout(ids: readonly string[], constraints: readonly PanelConstraints[]): number[] {
    const controlled = options.modelValue();
    if (controlled !== undefined && controlled.length === ids.length) {
      return controlled.slice();
    }
    const autoSaveId = options.autoSaveId();
    const saved = autoSaveId === undefined ? undefined : loadLayout(autoSaveId, ids, options.storage());
    if (saved !== undefined) {
      return fitLayout(saved, constraints);
    }
    if (idsRef.value.length > 0) {
      return carryLayout({ ids: idsRef.value, layout: layoutRef.value }, ids, constraints);
    }
    const defaults = options.defaultLayout();
    if (defaults !== undefined && defaults.length === ids.length) {
      return fitLayout(defaults, constraints);
    }
    return initialLayout(constraints);
  }

  function setPanels(nextIds: string[], nextSizes: PanelSizes[], measured = space): void {
    panelSizes = nextSizes;
    if (measured > 0) space = measured;
    const rem = remSize();
    const nextConstraints = nextSizes.map((panel) => constraintsOf(panel, space, rem));
    const idsChanged =
      nextIds.length !== idsRef.value.length ||
      nextIds.some((id, index) => id !== idsRef.value[index]);
    if (!idsChanged && sameConstraints(nextConstraints, constraintsRef.value)) return;
    if (!idsChanged) {
      constraintsRef.value = nextConstraints;
      if (snapshot.value.matches("dragging")) return;
      const fitted = fitLayout(current(), nextConstraints);
      if (!request(fitted, "resize")) {
        syncOutputs(false);
      }
      commitActor.send({ type: "RESET" });
      return;
    }
    const nextLayout = resolveStartLayout(nextIds, nextConstraints);
    commitActor.send({ type: "RESET" });
    idsRef.value = nextIds;
    constraintsRef.value = nextConstraints;
    for (const id of initializedPanels) {
      if (!nextIds.includes(id)) initializedPanels.delete(id);
    }
    applyLayout(nextLayout, false);
  }

  function setSpace(nextSpace: number): void {
    if (sameSize(nextSpace, space) || nextSpace <= 0) return;
    space = nextSpace;
    if (
      !panelSizes.some(
        (panel) => isAbsolute(panel.minSize) || isAbsolute(panel.maxSize) || isAbsolute(panel.collapsedSize),
      )
    ) {
      return;
    }
    const rem = remSize();
    const nextConstraints = panelSizes.map((panel) => constraintsOf(panel, space, rem));
    constraintsRef.value = nextConstraints;
    if (!snapshot.value.matches("dragging")) {
      const fitted = fitLayout(current(), nextConstraints);
      if (!request(fitted, "resize")) {
        syncOutputs(false);
      }
      commitActor.send({ type: "RESET" });
    }
  }

  function setHandles(nextHandles: Record<string, number>): void {
    if (!sameRecord(nextHandles, handlesRef.value)) {
      handlesRef.value = nextHandles;
      syncOutputs(false);
    }
  }

  function collapsePanel(
    index: number,
    reason: ResizableLayoutChangeReason,
    event?: Event,
    lockedHandles: readonly boolean[] = [],
  ): boolean {
    const constraints = constraintsRef.value;
    const layout = current();
    const panel = constraints[index];
    const currentSize = layout[index];
    if (panel === undefined || currentSize === undefined || !panel.collapsible || isCollapsed(panel, currentSize)) {
      return false;
    }
    const next = resizePanel(layout, constraints, index, panel.collapsed, 1, lockedHandles);
    const nextSize = next[index];
    return nextSize !== undefined && isCollapsed(panel, nextSize) && commitNow(next, reason, event);
  }

  function expandPanel(
    index: number,
    reason: ResizableLayoutChangeReason,
    event?: Event,
    lockedHandles: readonly boolean[] = [],
  ): boolean {
    const constraints = constraintsRef.value;
    const ids = idsRef.value;
    const layout = current();
    const panel = constraints[index];
    const id = ids[index];
    const currentSize = layout[index];
    if (
      panel === undefined ||
      id === undefined ||
      currentSize === undefined ||
      !isCollapsed(panel, currentSize)
    ) {
      return false;
    }
    const target = Math.max(panel.min, expandedSizes.get(id) ?? panel.initial ?? panel.min);
    const next = resizePanel(layout, constraints, index, target, 1, lockedHandles);
    const nextSize = next[index];
    return nextSize !== undefined && !isCollapsed(panel, nextSize) && commitNow(next, reason, event);
  }

  function toggleAtHandle(handle: number, event?: KeyboardEvent | MouseEvent): void {
    const constraints = constraintsRef.value;
    const target = toggleTarget(constraints, handle);
    if (target === null) return;
    const panel = constraints[target];
    const size = current()[target];
    if (panel === undefined || size === undefined) return;
    if (isCollapsed(panel, size)) {
      expandPanel(target, "collapse", event, locked());
    } else {
      collapsePanel(target, "collapse", event, locked());
    }
  }

  function endDrag(event?: PointerEvent, restore = false): void {
    const snap = snapshot.value;
    if (!snap.matches("dragging")) return;
    const start = snap.context.startLayout;
    actor.send({ type: restore ? "DRAG_CANCEL" : "DRAG_END" });
    if (start === null) return;
    if (restore) {
      request(fitLayout(start, constraintsRef.value), "drag", event);
      commitActor.send({ type: "RESET" });
      return;
    }
    request(fitLayout(current(), constraintsRef.value), "drag", event);
    complete(start, "drag", event);
  }

  function commitKeys(event?: Event): void {
    const snap = snapshot.value;
    if (!snap.matches("stepping")) return;
    const { startLayout, lastEvent } = snap.context;
    actor.send({ type: "END_KEYS" });
    if (startLayout !== null) {
      complete(startLayout, "step-key", event ?? lastEvent);
    }
  }

  const dom = createResizableDom({
    rootEl: () => rootEl.value,
    ids: () => idsRef.value,
    setPanels,
    setHandles,
    setSpace,
    handleIndex,
    handleDisabled,
    vertical,
    startDrag: (handle, key, event) => {
      if (isDisabled.value || snapshot.value.matches("dragging")) return false;
      if (snapshot.value.matches("stepping")) commitKeys(event);
      dom.refresh();
      actor.send({
        type: "START_DRAG",
        handleKey: key,
        handleIndex: handle,
        startLayout: current(),
        event,
      });
      return snapshot.value.matches("dragging");
    },
    dragBy: (delta, event) => {
      const snap = snapshot.value;
      if (!snap.matches("dragging") || snap.context.startLayout === null || snap.context.activeHandleIndex === null) {
        return;
      }
      actor.send({ type: "DRAG_MOVE", event });
      request(
        resizeAt(snap.context.startLayout, constraintsRef.value, snap.context.activeHandleIndex, delta, 0.5, locked()),
        "drag",
        event,
      );
    },
    endDrag,
    setHover: (key, hovered) => {
      if (stopped) return;
      actor.send(hovered ? { type: "HOVER_ENTER", handleKey: key } : { type: "HOVER_LEAVE", handleKey: key });
    },
    onHandleUnmount: (key) => {
      if (stopped) return;
      const snap = snapshot.value;
      const wasActive = snap.context.activeHandleKey === key;
      const wasDragging = snap.matches("dragging") && wasActive;
      const wasStepping = snap.matches("stepping") && wasActive;
      const start = snap.context.startLayout;
      const lastEvent = snap.context.lastEvent;
      actor.send({ type: "HANDLE_UNMOUNT", handleKey: key });
      if (wasDragging && start !== null) {
        complete(start, "drag", lastEvent);
      } else if (wasStepping && start !== null) {
        complete(start, "step-key", lastEvent);
      }
    },
    handleValue: (key) => handleValueRefs.get(key)?.value ?? null,
  });

  watch(
    () => options.modelValue(),
    (controlled) => {
      if (controlled === undefined || controlled.length !== idsRef.value.length) return;
      const next = controlled.slice();
      if (!sameLayout(next, layoutRef.value)) {
        applyLayout(next, true);
      }
      commitActor.send({ type: "OWNER_UPDATE", layout: next });
    },
    { flush: "sync" },
  );

  watch(
    isDisabled,
    (nextDisabled) => {
      if (!nextDisabled) return;
      const snap = snapshot.value;
      if (snap.matches("dragging")) {
        dom.stopAll();
        endDrag();
      } else if (snap.matches("stepping")) {
        commitKeys();
      }
      actor.send({ type: "DISABLE" });
    },
    { flush: "sync" },
  );

  let detachController: (() => void) | undefined;
  let stopFieldset: (() => void) | undefined;

  const family: ResizableFamily = {
    orientation: () => orientation.value,
    disabled: () => isDisabled.value,
    dragging: () => isDragging.value,
    layout: () => layoutRef.value,
    getLayout: () => current().slice(),
    setLayout: (layout, { reason = "imperative", event }: ResizableChangeOptions = {}) => {
      dom.refresh();
      const constraints = constraintsRef.value;
      if (layout.length !== constraints.length) return false;
      return commitNow(fitLayout(layout, constraints), reason, event);
    },
    collapse: (panel, { reason = "imperative", event }: ResizableChangeOptions = {}) => {
      dom.refresh();
      return collapsePanel(indexOf(panel), reason, event);
    },
    expand: (panel, { reason = "imperative", event }: ResizableChangeOptions = {}) => {
      dom.refresh();
      return expandPanel(indexOf(panel), reason, event);
    },
    resize: (panel, size: ResizableSize, { reason = "imperative", event }: ResizableChangeOptions = {}) => {
      dom.refresh();
      const index = indexOf(panel);
      const target = toPercent(size, space, remSize());
      if (index < 0 || index >= current().length || target === undefined) return false;
      return commitNow(resizePanel(current(), constraintsRef.value, index, target), reason, event);
    },
    isCollapsed: (panel) => {
      const index = indexOf(panel);
      const constraints = constraintsRef.value[index];
      const size = current()[index];
      return constraints !== undefined && size !== undefined && isCollapsed(constraints, size);
    },
    bindRoot: (el) => {
      rootEl.value = el;
      stopFieldset?.();
      stopFieldset = watchFieldsetDisabled(el, (next) => {
        formDisabled.value = next;
      });
      const unbindDom = dom.bindRoot(el);
      return () => {
        unbindDom();
        stopFieldset?.();
        stopFieldset = undefined;
        if (rootEl.value === el) rootEl.value = null;
      };
    },
    registerPanel: (entry: ResizablePanelEntry) => dom.registerPanel(entry),
    notifyPanelSizesChange: () => dom.schedule(),
    panelSize: (key) => ensureRef(panelSizeRefs, key, 0).value,
    panelCollapsed: (key) => ensureRef(panelCollapsedRefs, key, false).value,
    panelCollapsedZero: (key) => ensureRef(panelCollapsedZeroRefs, key, false).value,
    registerHandle: (entry: ResizableHandleEntry) => dom.registerHandleEntry(entry),
    notifyHandleDisabledChange: (key) => {
      syncOutputs(false);
      const disabledNow = Boolean(dom.handleEntries.get(key)?.disabled());
      if (!disabledNow) return;
      const snap = snapshot.value;
      if (snap.matches("dragging") && snap.context.activeHandleKey === key) {
        dom.stopHandleDrag(key);
        endDrag();
      } else if (snap.matches("stepping") && snap.context.activeHandleKey === key) {
        commitKeys();
      }
    },
    handleValue: (key) => ensureRef<HandleValue | null>(handleValueRefs, key, null).value,
    handleDragging: (key) => ensureRef(handleDraggingRefs, key, false).value,
    handleHovering: (key) => ensureRef(handleHoveringRefs, key, false).value,
    onHandleKeydown: (event, key, el) => {
      if (stopped || event.defaultPrevented || isInputMethodKeydown(event)) return;
      if (snapshot.value.matches("dragging")) return;
      const handle = handleIndex(key);
      if (handle === null || handleDisabled(key)) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "Enter") {
        event.preventDefault();
        dom.refresh();
        toggleAtHandle(handle, event);
        return;
      }
      const constraints = constraintsRef.value;
      const layout = current();
      const delta =
        event.key === "Home"
          ? homeDelta(layout, constraints, handle)
          : event.key === "End"
            ? endDelta(layout, constraints, handle)
            : keyDelta(event.key, {
                vertical: vertical(),
                rtl: isRightToLeft(el),
                step: options.step(),
                largeStep: options.largeStep(),
                shiftKey: event.shiftKey,
              });
      if (delta === null) return;
      event.preventDefault();
      const snap = snapshot.value;
      if (!snap.matches("stepping")) {
        dom.refresh();
      } else if (snap.context.activeHandleKey !== key) {
        commitKeys(event);
        dom.refresh();
      }
      actor.send({
        type: "KEY_STEP",
        handleKey: key,
        handleIndex: handle,
        startLayout: current(),
        event,
      });
      if (snapshot.value.matches("stepping") && snapshot.value.context.activeHandleKey === key) {
        request(resizeAt(current(), constraintsRef.value, handle, delta, 1, locked()), "step-key", event);
      }
    },
    onHandleKeyup: (event) => commitKeys(event),
    onHandleFocusout: () => commitKeys(),
    onHandleDblclick: (event, key) => {
      if (stopped || snapshot.value.matches("dragging")) return;
      const handle = handleIndex(key);
      if (handle === null || handleDisabled(key)) return;
      dom.refresh();
      toggleAtHandle(handle, event);
    },
  };

  watch(
    () => options.controller(),
    (controller) => {
      detachController?.();
      detachController = controller === undefined ? undefined : attachResizableController(controller, family);
    },
    { immediate: true, flush: "sync" },
  );

  onBeforeUnmount(() => {
    stopped = true;
    stopFieldset?.();
    detachController?.();
    dom.destroy();
    commitActor.stop();
    actor.stop();
  });

  return family;
}

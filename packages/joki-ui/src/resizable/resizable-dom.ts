// DOM reconciliation, rAF-throttled container observation, pointer drag tracking,
// and directional limit-aware cursor selection for JokiResizable.
//
// Adapted from ui-sdk's resizable DOM and pointer drag helpers (https://github.com/vercel-labs/ui,
// packages/core/src/components/resizable/resizable-dom.ts and
// packages/core/src/foundation/drag-and-drop/pointer.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

import { isRightToLeft } from "../shared/roving-focus.js";
import type { HandleValue, ResizableHandleEntry, ResizablePanelEntry } from "./resizable-context.js";
import {
  refreshCursor,
  registerHandle,
  releaseHandle,
  swallowNextClick,
  type HandleTarget,
} from "./resizable-handles.js";
import type { PanelSizes } from "./resizable-layout.js";

const DRAG_THRESHOLD = 3;
const EPSILON = 1e-6;

interface PointerSample {
  x: number;
  y: number;
  event: PointerEvent;
}

interface BindDragOptions {
  readonly cancelOnEscape?: boolean;
  readonly onMove: (sample: PointerSample) => void;
  readonly onEnd: (event: PointerEvent, canceled: boolean) => void;
}

function bindDrag(el: HTMLElement, down: PointerEvent, options: BindDragOptions): () => void {
  const doc = el.ownerDocument;
  const view = doc.defaultView ?? window;
  const pointerId = down.pointerId;
  let frame = 0;
  let hasPending = false;
  const pending: PointerSample = {
    x: down.clientX,
    y: down.clientY,
    event: down,
  };
  let dragged = false;

  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Synthetic PointerEvents have no active pointer to capture.
  }

  const flush = () => {
    frame = 0;
    if (!hasPending) return;
    hasPending = false;
    options.onMove(pending);
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (event.pointerType === "mouse" && event.buttons === 0) {
      end(event, false);
      return;
    }
    if (
      !dragged &&
      (Math.abs(event.clientX - down.clientX) >= DRAG_THRESHOLD ||
        Math.abs(event.clientY - down.clientY) >= DRAG_THRESHOLD)
    ) {
      dragged = true;
    }
    pending.x = event.clientX;
    pending.y = event.clientY;
    pending.event = event;
    hasPending = true;
    if (frame === 0) frame = view.requestAnimationFrame(flush);
  };

  const onUp = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (dragged) swallowNextClick(doc);
    end(event, false);
  };

  const onCancel = (event: PointerEvent) => {
    if (event.pointerId === pointerId) end(event, true);
  };

  const onEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    if (dragged) swallowNextClick(doc, true, pointerId);
    end(pending.event, true);
  };

  doc.addEventListener("pointermove", onMove);
  doc.addEventListener("pointerup", onUp);
  doc.addEventListener("pointercancel", onCancel);
  if (options.cancelOnEscape) {
    doc.addEventListener("keydown", onEscape, true);
  }

  function stop(): void {
    if (frame !== 0) view.cancelAnimationFrame(frame);
    frame = 0;
    hasPending = false;
    doc.removeEventListener("pointermove", onMove);
    doc.removeEventListener("pointerup", onUp);
    doc.removeEventListener("pointercancel", onCancel);
    doc.removeEventListener("keydown", onEscape, true);
    if (el.hasPointerCapture?.(pointerId)) {
      try {
        el.releasePointerCapture(pointerId);
      } catch {
        // Capture may already have been released by the browser.
      }
    }
  }

  function end(event: PointerEvent, canceled: boolean): void {
    flush();
    stop();
    options.onEnd(event, canceled);
  }

  return stop;
}

function compareDocumentOrder(a: Node, b: Node): number {
  if (a === b) return 0;
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

function isAfter(first: Node, second: Node): boolean {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
}

export interface ResizableDomGroup {
  readonly rootEl: () => HTMLElement | null;
  readonly ids: () => readonly string[];
  readonly setPanels: (ids: string[], sizes: PanelSizes[], space: number) => void;
  readonly setHandles: (handles: Record<string, number>) => void;
  readonly setSpace: (space: number) => void;
  readonly handleIndex: (key: string) => number | null;
  readonly handleDisabled: (key: string) => boolean;
  readonly vertical: () => boolean;
  readonly startDrag: (handle: number, key: string, event: PointerEvent) => boolean;
  readonly dragBy: (delta: number, event: PointerEvent) => void;
  readonly endDrag: (event?: PointerEvent, restore?: boolean) => void;
  readonly setHover: (key: string, hovered: boolean) => void;
  readonly onHandleUnmount: (key: string) => void;
  readonly handleValue: (key: string) => HandleValue | null;
}

export function createResizableDom(group: ResizableDomGroup) {
  const panelEntries = new Map<string, ResizablePanelEntry>();
  const handleEntries = new Map<string, ResizableHandleEntry>();
  const drags = new Map<string, () => void>();
  let space = 0;
  let scheduled = false;
  let destroyed = false;

  function connectedPanels(): { readonly entry: ResizablePanelEntry; readonly el: HTMLElement }[] {
    const list: { readonly entry: ResizablePanelEntry; readonly el: HTMLElement }[] = [];
    for (const entry of panelEntries.values()) {
      const el = entry.el();
      if (el !== null && el.isConnected) list.push({ entry, el });
    }
    list.sort((a, b) => compareDocumentOrder(a.el, b.el));
    return list;
  }

  function connectedHandles(): { readonly entry: ResizableHandleEntry; readonly el: HTMLElement }[] {
    const list: { readonly entry: ResizableHandleEntry; readonly el: HTMLElement }[] = [];
    for (const entry of handleEntries.values()) {
      const el = entry.el();
      if (el !== null && el.isConnected) list.push({ entry, el });
    }
    list.sort((a, b) => compareDocumentOrder(a.el, b.el));
    return list;
  }

  function spaceOf(panels: readonly { readonly el: HTMLElement }[] = connectedPanels()): number {
    const axis = group.vertical() ? "height" : "width";
    let total = 0;
    for (const { el } of panels) {
      total += el.getBoundingClientRect()[axis];
    }
    return total;
  }

  function measure(): void {
    if (destroyed) return;
    space = spaceOf();
    group.setSpace(space);
  }

  function reconcile(): void {
    if (destroyed) return;
    const panels = connectedPanels();
    space = spaceOf(panels);
    group.setPanels(
      panels.map(({ entry }) => entry.key),
      panels.map(({ entry }) => entry.sizes()),
      space,
    );
    const handles: Record<string, number> = {};
    let before = -1;
    for (const { entry, el } of connectedHandles()) {
      while (before + 1 < panels.length && isAfter(panels[before + 1]!.el, el)) {
        before += 1;
      }
      handles[entry.key] = before;
    }
    group.setHandles(handles);
  }

  function schedule(): void {
    if (scheduled || destroyed) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      reconcile();
    });
  }

  function refresh(): void {
    if (destroyed || panelEntries.size === 0) return;
    const ids = group.ids();
    if (ids.length === 0) {
      reconcile();
      return;
    }
    const panelSizes = ids.map((id) => panelEntries.get(id)?.sizes() ?? {});
    group.setPanels([...ids], panelSizes, space);
  }

  function cursor(key: string, el: HTMLElement): string {
    const value = group.handleValue(key);
    const vertical = group.vertical();
    const both = vertical ? "ns-resize" : "ew-resize";
    if (value === null) return both;
    const atMin = value.now <= value.min + EPSILON;
    const atMax = value.now >= value.max - EPSILON;
    if (atMin === atMax) return both;
    if (vertical) return atMin ? "s-resize" : "n-resize";
    return atMin !== isRightToLeft(el) ? "e-resize" : "w-resize";
  }

  function press(event: PointerEvent, key: string, el: HTMLElement, release: () => void): void {
    const handle = group.handleIndex(key);
    if (handle === null) {
      release();
      return;
    }
    measure();
    if (space <= 0 || !group.startDrag(handle, key, event)) {
      release();
      return;
    }
    const rtl = isRightToLeft(group.rootEl() ?? el);
    const vertical = group.vertical();
    const origin = vertical ? event.clientY : event.clientX;
    const stop = bindDrag(el, event, {
      cancelOnEscape: true,
      onMove: (sample) => {
        const moved = (vertical ? sample.y : sample.x) - origin;
        group.dragBy(((rtl && !vertical ? -moved : moved) / space) * 100, sample.event);
        refreshCursor(el.ownerDocument);
      },
      onEnd: (end, canceled) => {
        drags.delete(key);
        group.endDrag(end, canceled && end.type !== "pointercancel");
        release();
      },
    });
    drags.set(key, () => {
      stop();
      release();
    });
  }

  function bindRoot(el: HTMLElement): () => void {
    reconcile();
    if (typeof ResizeObserver === "undefined") {
      return () => {};
    }
    const view = el.ownerDocument.defaultView ?? window;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (frame === 0) {
        frame = view.requestAnimationFrame(() => {
          frame = 0;
          measure();
        });
      }
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (frame !== 0) view.cancelAnimationFrame(frame);
      frame = 0;
    };
  }

  function registerPanel(entry: ResizablePanelEntry): () => void {
    panelEntries.set(entry.key, entry);
    schedule();
    return () => {
      if (panelEntries.get(entry.key) === entry) {
        panelEntries.delete(entry.key);
      }
      schedule();
    };
  }

  function registerHandleEntry(entry: ResizableHandleEntry): () => void {
    handleEntries.set(entry.key, entry);
    schedule();
    const el = entry.el();
    let unregister: (() => void) | undefined;
    if (el !== null) {
      const target: HandleTarget = {
        el,
        root: () => group.rootEl(),
        axis: () =>
          group.handleDisabled(entry.key) || group.handleIndex(entry.key) === null
            ? null
            : group.vertical()
              ? "y"
              : "x",
        cursor: () => cursor(entry.key, el),
        start: (event) => press(event, entry.key, el, () => releaseHandle(target)),
        hover: (hovered) => group.setHover(entry.key, hovered),
      };
      unregister = registerHandle(target);
    }
    return () => {
      unregister?.();
      const stop = drags.get(entry.key);
      drags.delete(entry.key);
      if (stop !== undefined) {
        stop();
      }
      if (handleEntries.get(entry.key) === entry) {
        handleEntries.delete(entry.key);
      }
      group.onHandleUnmount(entry.key);
      schedule();
    };
  }

  function stopHandleDrag(key: string): boolean {
    const stop = drags.get(key);
    if (stop === undefined) return false;
    drags.delete(key);
    stop();
    return true;
  }

  function stopAll(): void {
    for (const stop of drags.values()) {
      stop();
    }
    drags.clear();
  }

  function destroy(): void {
    destroyed = true;
    stopAll();
    panelEntries.clear();
    handleEntries.clear();
  }

  return {
    panelEntries,
    handleEntries,
    measure,
    reconcile,
    schedule,
    refresh,
    bindRoot,
    registerPanel,
    registerHandleEntry,
    stopHandleDrag,
    stopAll,
    destroy,
  };
}

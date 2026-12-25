/* Pointer, track-press, and wheel input handling for JokiScrollArea scrollbars and thumbs.

   Adapted from ui-sdk's scroll-area pointer and drag modules (https://github.com/vercel-labs/ui,
   packages/core/src/components/scroll-area/scroll-area-pointer.ts and
   packages/core/src/foundation/drag-and-drop/pointer.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import {
  draggedPosition,
  EDGE_TOLERANCE,
  maxScroll,
  pageDirection,
  pageLength,
  positionAt,
  thumbGeometry,
  wheelPixels,
  type AxisMetrics,
  type ScrollAreaAxis,
} from "./scroll-area-geometry.js";

export interface ScrollbarHost {
  readonly viewport: () => HTMLElement | undefined;
  readonly metrics: Readonly<Record<ScrollAreaAxis, AxisMetrics>>;
  readonly track: Readonly<Record<ScrollAreaAxis, number>>;
  readonly rtl: () => boolean;
  readonly measure: () => void;
  readonly readDirection: () => void;
  readonly scrollTo: (axis: ScrollAreaAxis, position: number, behavior?: ScrollBehavior) => void;
  readonly release: () => void;
  readonly stopEasing: () => void;
  readonly startDrag: (axis: ScrollAreaAxis) => void;
  readonly endDrag: () => void;
}

const LINE_HEIGHT_PX = 16;
const DRAG_THRESHOLD_PX = 3;
const HOLD_REPEAT_DELAY_MS = 400;
const HOLD_REPEAT_INTERVAL_MS = 60;

interface PointerSample {
  x: number;
  y: number;
  event: PointerEvent;
}

interface ActiveDrag {
  readonly down: PointerEvent;
  readonly cancel: () => void;
}

function isDragDistance(dx: number, dy: number): boolean {
  return Math.abs(dx) >= DRAG_THRESHOLD_PX || Math.abs(dy) >= DRAG_THRESHOLD_PX;
}

function isSecondaryPointer(event: PointerEvent): boolean {
  return !event.isPrimary && event.pointerType !== "mouse" && event.pointerType !== "";
}

function swallowNextClick(doc: Document, untilRelease = false, pointerId?: number): void {
  const view = doc.defaultView ?? window;
  const ours = (event: Event) =>
    pointerId === undefined || !("pointerId" in event) || event.pointerId === pointerId;

  const swallow = (event: Event) => {
    if (!ours(event)) return;
    event.preventDefault();
    event.stopPropagation();
    doc.removeEventListener("click", swallow, true);
  };
  const forget = () => {
    doc.removeEventListener("click", swallow, true);
    doc.removeEventListener("pointerdown", onPress, true);
    doc.removeEventListener("pointerup", onRelease, true);
    doc.removeEventListener("pointercancel", onRelease, true);
  };
  const onPress = (event: Event) => {
    if (ours(event)) forget();
  };
  const onRelease = (event: Event) => {
    if (ours(event)) view.setTimeout(forget, 0);
  };

  doc.addEventListener("click", swallow, true);
  doc.addEventListener("pointerdown", onPress, true);
  if (!untilRelease) {
    view.setTimeout(forget, 0);
    return;
  }
  doc.addEventListener("pointerup", onRelease, true);
  doc.addEventListener("pointercancel", onRelease, true);
}

function bindDrag(
  el: HTMLElement,
  down: PointerEvent,
  options: {
    readonly cancelOnEscape?: boolean;
    readonly onMove: (sample: PointerSample) => void;
    readonly onEnd: (event: PointerEvent, canceled: boolean) => void;
  },
): () => void {
  const doc = el.ownerDocument;
  const view = doc.defaultView ?? window;
  const pointerId = down.pointerId;
  let frame = 0;
  let hasPending = false;
  const pending: PointerSample = { x: down.clientX, y: down.clientY, event: down };
  let dragged = false;

  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Synthetic events have no active pointer to capture.
  }

  const flush = () => {
    frame = 0;
    if (!hasPending) return;
    hasPending = false;
    options.onMove(pending);
  };

  const stop = () => {
    if (frame !== 0) {
      view.cancelAnimationFrame(frame);
      frame = 0;
    }
    doc.removeEventListener("pointermove", onMove);
    doc.removeEventListener("pointerup", onUp);
    doc.removeEventListener("pointercancel", onCancel);
    doc.removeEventListener("keydown", onEscape, true);
    if (typeof el.hasPointerCapture === "function" && el.hasPointerCapture(pointerId)) {
      el.releasePointerCapture(pointerId);
    }
  };

  const end = (event: PointerEvent, canceled: boolean) => {
    flush();
    stop();
    options.onEnd(event, canceled);
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (event.pointerType === "mouse" && event.buttons === 0) {
      end(event, false);
      return;
    }
    if (!dragged && isDragDistance(event.clientX - down.clientX, event.clientY - down.clientY)) {
      dragged = true;
    }
    pending.x = event.clientX;
    pending.y = event.clientY;
    pending.event = event;
    hasPending = true;
    if (frame === 0) {
      frame = view.requestAnimationFrame(flush);
    }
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

  return stop;
}

function createDragSession() {
  let running: ActiveDrag | undefined;

  return {
    accepts(event: PointerEvent): boolean {
      if (event.button !== 0 || isSecondaryPointer(event) || event.defaultPrevented) {
        return false;
      }
      if (
        running !== undefined &&
        running.down !== event &&
        running.down.pointerType === event.pointerType
      ) {
        running.cancel();
      }
      return running === undefined;
    },
    start(
      el: HTMLElement,
      down: PointerEvent,
      options: {
        readonly cancelOnEscape?: boolean;
        readonly onMove: (sample: PointerSample) => void;
        readonly onEnd: (event: PointerEvent, canceled: boolean) => void;
      },
    ): void {
      const finish = () => {
        if (running === drag) running = undefined;
      };
      const stop = bindDrag(el, down, {
        ...options,
        onEnd(event, canceled) {
          finish();
          options.onEnd(event, canceled);
        },
      });
      const drag: ActiveDrag = {
        down,
        cancel() {
          finish();
          stop();
          options.onEnd(down, true);
        },
      };
      running = drag;
    },
    cancel(): void {
      running?.cancel();
    },
  };
}

function repeatWhileHeld(view: Window, step: () => boolean): () => void {
  let timer: number | undefined;
  const tick = (wait: number) => {
    timer = view.setTimeout(() => {
      if (step()) tick(HOLD_REPEAT_INTERVAL_MS);
    }, wait);
  };
  if (step()) tick(HOLD_REPEAT_DELAY_MS);
  return () => {
    if (timer !== undefined) view.clearTimeout(timer);
  };
}

function suspendSnap(el: HTMLElement): () => void {
  const saved = el.style.scrollSnapType;
  el.style.scrollSnapType = "none";
  return () => {
    el.style.scrollSnapType = saved;
  };
}

function scaleOf(el: HTMLElement, axis: ScrollAreaAxis): number {
  const rect = el.getBoundingClientRect();
  const layout = axis === "y" ? el.offsetHeight : el.offsetWidth;
  const screen = axis === "y" ? rect.height : rect.width;
  return layout > 0 && screen > 0 ? screen / layout : 1;
}

function trackPoint(el: HTMLElement, axis: ScrollAreaAxis, event: PointerEvent): number {
  const view = el.ownerDocument.defaultView ?? window;
  const rect = el.getBoundingClientRect();
  const style = view.getComputedStyle(el);
  const px = (value: string) => Number.parseFloat(value) || 0;
  const scale = scaleOf(el, axis);
  if (axis === "y") {
    return (
      (event.clientY - rect.top) / scale - px(style.borderTopWidth) - px(style.paddingTop)
    );
  }
  if (style.direction === "rtl") {
    return (
      (rect.right - event.clientX) / scale -
      px(style.borderRightWidth) -
      px(style.paddingRight)
    );
  }
  return (
    (event.clientX - rect.left) / scale - px(style.borderLeftWidth) - px(style.paddingLeft)
  );
}

export function createScrollbarInput(host: ScrollbarHost) {
  const thumbs = new Map<ScrollAreaAxis, HTMLElement>();
  const drags = createDragSession();
  let holder: HTMLElement | undefined;

  const endPress = (el: HTMLElement) => {
    if (holder !== el) return;
    holder = undefined;
    drags.cancel();
  };

  function forwardWheel(event: WheelEvent): void {
    const vp = host.viewport();
    if (vp === undefined || event.ctrlKey) return;
    if (event.deltaX !== 0) host.readDirection();
    host.measure();
    const dx = wheelPixels(event.deltaX, event.deltaMode, LINE_HEIGHT_PX, host.metrics.x.client);
    const dy = wheelPixels(event.deltaY, event.deltaMode, LINE_HEIGHT_PX, host.metrics.y.client);
    const canScroll = (delta: number, axis: ScrollAreaAxis) => {
      const toward = axis === "x" && host.rtl() ? -delta : delta;
      if (toward < 0) return host.metrics[axis].position > 0;
      return (
        toward > 0 &&
        maxScroll(host.metrics[axis]) - host.metrics[axis].position >= EDGE_TOLERANCE
      );
    };
    if (!canScroll(dx, "x") && !canScroll(dy, "y")) return;
    event.preventDefault();
    if (dy < 0) {
      host.release();
    } else {
      host.stopEasing();
    }
    vp.scrollBy({ left: dx, top: dy, behavior: "instant" });
  }

  function startThumbDrag(
    el: HTMLElement,
    down: PointerEvent,
    axis: ScrollAreaAxis,
    start: number,
  ): void {
    const vp = host.viewport();
    if (vp === undefined) return;
    const from = axis === "y" ? down.clientY : down.clientX;
    const scale = scaleOf(el, axis);
    const restoreSnap = suspendSnap(vp);
    host.stopEasing();
    host.startDrag(axis);
    holder = el;
    drags.start(el, down, {
      cancelOnEscape: true,
      onMove: (sample) => {
        const distance = ((axis === "y" ? sample.y : sample.x) - from) / scale;
        const delta = axis === "x" && host.rtl() ? -distance : distance;
        host.scrollTo(
          axis,
          draggedPosition(start, delta, host.metrics[axis], host.track[axis]),
        );
      },
      onEnd: (end, canceled) => {
        if (canceled && holder === el && end.type === "pointermove") {
          host.scrollTo(axis, start);
        }
        holder = undefined;
        restoreSnap();
        host.endDrag();
      },
    });
  }

  function bindThumb(el: HTMLElement, axis: ScrollAreaAxis): () => void {
    thumbs.set(axis, el);
    const onPointerDown = (event: PointerEvent) => {
      if (host.viewport() === undefined || !drags.accepts(event)) return;
      event.stopPropagation();
      event.preventDefault();
      if (axis === "x") host.readDirection();
      host.measure();
      startThumbDrag(el, event, axis, host.metrics[axis].position);
    };
    el.addEventListener("pointerdown", onPointerDown);
    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      endPress(el);
      if (thumbs.get(axis) === el) thumbs.delete(axis);
    };
  }

  function pressTrack(event: PointerEvent, el: HTMLElement, axis: ScrollAreaAxis): void {
    if (host.viewport() === undefined || !drags.accepts(event)) return;
    event.preventDefault();
    if (axis === "x") host.readDirection();
    host.measure();
    let point = trackPoint(el, axis, event);
    if (event.altKey) {
      const position = positionAt(point, host.metrics[axis], host.track[axis]);
      host.scrollTo(axis, position);
      const thumb = thumbs.get(axis);
      if (thumb !== undefined) {
        startThumbDrag(thumb, event, axis, position);
      }
      return;
    }
    const direction = pageDirection(
      point,
      thumbGeometry(host.metrics[axis], host.track[axis]),
    );
    if (direction === 0) return;
    if (axis === "y" && direction < 0) host.release();
    const page = pageLength(host.metrics[axis].client);
    const max = maxScroll(host.metrics[axis]);
    let target = host.metrics[axis].position;
    const view = el.ownerDocument.defaultView ?? window;
    const stopRepeat = repeatWhileHeld(view, () => {
      const thumb = thumbGeometry(
        { ...host.metrics[axis], position: target },
        host.track[axis],
      );
      if (pageDirection(point, thumb) !== direction) return false;
      target = Math.min(Math.max(target + direction * page, 0), max);
      host.scrollTo(axis, target, "auto");
      return target > 0 && target < max;
    });
    holder = el;
    drags.start(el, event, {
      onMove: (sample) => {
        point = trackPoint(el, axis, sample.event);
      },
      onEnd: () => {
        holder = undefined;
        stopRepeat();
      },
    });
  }

  return { forwardWheel, bindThumb, pressTrack, endPress };
}

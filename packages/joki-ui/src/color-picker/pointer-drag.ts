/* Pointer drag handle for 2D color areas and 1D channel sliders: primary-button predicate,
   pointer capture, document listeners, rAF-throttled moves flushed before end, mouse buttons===0
   guard, and post-drag click swallowing.

   Follows ui-sdk's pointer drag helper (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/drag-and-drop/pointer.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

export interface PointerSample {
  x: number;
  y: number;
  event: PointerEvent;
}

export interface PointerDragOptions {
  readonly onMove: (sample: Readonly<PointerSample>) => void;
  readonly onEnd: (event: PointerEvent, canceled: boolean) => void;
}

export interface PointerDragHandle {
  readonly down: PointerEvent;
  stop(): void;
}

const DRAG_THRESHOLD = 3;

function isDragDistance(dx: number, dy: number): boolean {
  return Math.abs(dx) >= DRAG_THRESHOLD || Math.abs(dy) >= DRAG_THRESHOLD;
}

function isSecondaryPointer(event: PointerEvent): boolean {
  return !event.isPrimary && event.pointerType !== "mouse" && event.pointerType !== "";
}

export function isPrimaryPointerDown(event: PointerEvent): boolean {
  return event.button === 0 && !isSecondaryPointer(event) && !event.defaultPrevented;
}

function swallowNextClick(doc: Document): void {
  const view = doc.defaultView ?? window;
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    doc.removeEventListener("click", swallow, true);
  };
  const forget = () => {
    doc.removeEventListener("click", swallow, true);
    doc.removeEventListener("pointerdown", forget, true);
  };
  doc.addEventListener("click", swallow, true);
  doc.addEventListener("pointerdown", forget, true);
  view.setTimeout(forget);
}

export function startPointerDrag(
  el: HTMLElement,
  down: PointerEvent,
  options: PointerDragOptions,
): PointerDragHandle {
  const doc = el.ownerDocument;
  const view = doc.defaultView ?? window;
  const pointerId = down.pointerId;
  let frame = 0;
  let hasPending = false;
  let dragged = false;
  let active = true;
  const pending: PointerSample = {
    x: down.clientX,
    y: down.clientY,
    event: down,
  };

  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Synthetic pointer events have no active pointer to capture.
  }

  const flush = () => {
    frame = 0;
    if (!hasPending || !active) return;
    hasPending = false;
    options.onMove(pending);
  };

  const stop = () => {
    if (!active) return;
    active = false;
    if (frame !== 0) {
      view.cancelAnimationFrame(frame);
      frame = 0;
    }
    hasPending = false;
    doc.removeEventListener("pointermove", onMove);
    doc.removeEventListener("pointerup", onUp);
    doc.removeEventListener("pointercancel", onCancel);
    if (el.hasPointerCapture?.(pointerId)) {
      el.releasePointerCapture(pointerId);
    }
  };

  const finish = (event: PointerEvent, canceled: boolean) => {
    if (!active) return;
    flush();
    stop();
    options.onEnd(event, canceled);
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (event.pointerType === "mouse" && event.buttons === 0) {
      finish(event, false);
      return;
    }
    if (!dragged && isDragDistance(event.clientX - down.clientX, event.clientY - down.clientY)) {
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
    finish(event, false);
  };

  const onCancel = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    finish(event, true);
  };

  doc.addEventListener("pointermove", onMove);
  doc.addEventListener("pointerup", onUp);
  doc.addEventListener("pointercancel", onCancel);

  return { down, stop };
}

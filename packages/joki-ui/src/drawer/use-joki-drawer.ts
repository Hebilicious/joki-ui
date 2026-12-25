/* Pointer swipe driver for JokiDrawer: connects DOM pointer and touch-arbitration events, WAAPI spring animations,
   and `--joki-drawer-progress` to `drawerGestureMachine`.

   The pointer capture, touch-scroll arbitration, ignored interactive targets, and WAAPI `linear()` spring sampling
   follow ui-sdk's pointer sheet driver (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/popups/sheet-pointer.ts, commit c4d98a8). ui-sdk is Copyright 2026 Vercel, Inc.,
   licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { onBeforeUnmount, shallowRef, watch, type Ref, type ShallowRef } from "vue";
import { prefersReducedMotion } from "../shared/presence.js";
import type { JokiDrawerSide } from "./drawer-context.js";
import {
  axisPoint,
  createVelocityTracker,
  DRAWER_PHYSICS,
  progressOf,
  sampleTranslate,
  scrollEdgesAt,
  settleTime,
  sizeAlong,
  solveSpring,
  springLinearEasing,
  translateValue,
} from "./drawer-gesture.js";
import { drawerGestureMachine, type SettleMotion } from "./drawer-machine.js";

export interface JokiDrawerOptions {
  readonly open: Ref<boolean>;
  readonly dialog: Readonly<ShallowRef<HTMLDialogElement | null>>;
  readonly side: () => JokiDrawerSide;
  readonly dismissible: () => boolean;
}

const IGNORED_TARGETS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-drawer-no-drag]';

function onBackdrop(dialog: HTMLDialogElement, event: PointerEvent): boolean {
  if (event.target !== dialog) return false;
  const box = dialog.getBoundingClientRect();
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
}

function ownsTarget(dialog: HTMLDialogElement, target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("dialog") === dialog;
}

function isIgnoredTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(IGNORED_TARGETS) !== null;
}

function supportsLinearEasing(): boolean {
  return (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("animation-timing-function", "linear(0, 1)")
  );
}

function canYieldToScroll(target: EventTarget | null, dialog: HTMLDialogElement | null, side: JokiDrawerSide, dy: number): boolean {
  if (dialog === null) return false;
  const scroll = scrollEdgesAt(target, dialog, side);
  return scroll !== null && (dy > 0 ? !scroll.atStart : !scroll.atEnd);
}

export function useJokiDrawer(options: JokiDrawerOptions) {
  const { open, dialog } = options;
  const progress = shallowRef(open.value ? "1" : "0");
  const tracker = createVelocityTracker();

  let activeAnimation: Animation | null = null;
  let detachDocListeners: (() => void) | undefined;
  let capturedPointerId: number | null = null;

  function setProgress(value: string): void {
    progress.value = value;
    dialog.value?.style.setProperty("--joki-drawer-progress", value);
  }

  function writeTranslate(side: JokiDrawerSide, size: number, extent: number): void {
    const element = dialog.value;
    if (element === null) return;
    element.style.translate = translateValue(side, size - extent);
    setProgress(progressOf(extent, size));
  }

  function stopAnimation(): void {
    activeAnimation?.cancel();
    activeAnimation = null;
  }

  function detachPointer(): void {
    detachDocListeners?.();
    detachDocListeners = undefined;
  }

  function releaseCapture(): void {
    if (capturedPointerId === null) return;
    const element = dialog.value;
    const id = capturedPointerId;
    capturedPointerId = null;
    if (element?.hasPointerCapture(id)) element.releasePointerCapture(id);
  }

  function animateSpring(
    element: HTMLDialogElement,
    side: JokiDrawerSide,
    size: number,
    motion: SettleMotion,
    onFinish: () => void,
  ): void {
    const solver = solveSpring(motion.response, motion.dampingRatio, motion.from - motion.to, motion.velocity);
    const duration = settleTime(solver);
    if (duration === 0 || (Math.abs(motion.to - motion.from) < 0.5 && motion.velocity === 0)) {
      queueMicrotask(onFinish);
      return;
    }
    const animation =
      Math.abs(motion.to - motion.from) < 1 || !supportsLinearEasing()
        ? element.animate(
            { translate: sampleTranslate(side, size, motion.to, solver, duration) },
            { duration, fill: "backwards" },
          )
        : element.animate(
            { translate: [translateValue(side, size - motion.from), translateValue(side, size - motion.to)] },
            { duration, easing: springLinearEasing(solver, motion.from, motion.to, duration), fill: "backwards" },
          );
    activeAnimation = animation;
    animation.onfinish = () => {
      if (activeAnimation === animation) {
        activeAnimation = null;
        onFinish();
      }
    };
  }

  const actor = useActorRef(drawerGestureMachine, {
    input: {
      getElement: () => dialog.value,
      isOpen: () => open.value,
      isReducedMotion: () => prefersReducedMotion(dialog.value),
      attachPointer: (time, y) => {
        detachPointer();
        tracker.reset();
        tracker.add(time, y);
        const doc = dialog.value?.ownerDocument ?? document;
        doc.addEventListener("pointermove", onPointermove, true);
        doc.addEventListener("pointerup", onPointerup, true);
        doc.addEventListener("pointercancel", onPointercancel, true);
        doc.addEventListener("touchmove", onTouchmove, { capture: true, passive: false });
        detachDocListeners = () => {
          doc.removeEventListener("pointermove", onPointermove, true);
          doc.removeEventListener("pointerup", onPointerup, true);
          doc.removeEventListener("pointercancel", onPointercancel, true);
          doc.removeEventListener("touchmove", onTouchmove, true);
        };
      },
      detachPointer,
      holdPosition: (side, size, extent) => {
        writeTranslate(side, size, extent);
      },
      beginDrag: (pointerId, side, size, extent) => {
        const element = dialog.value;
        if (element === null) return;
        element.ownerDocument.getSelection()?.removeAllRanges();
        element.style.userSelect = "none";
        try {
          element.setPointerCapture(pointerId);
          capturedPointerId = pointerId;
        } catch {
          // Element.setPointerCapture throws NotFoundError for synthetic PointerEvents with no active browser pointer.
        }
        writeTranslate(side, size, extent);
      },
      updateDrag: (side, size, extent) => {
        writeTranslate(side, size, extent);
      },
      endDrag: () => {
        releaseCapture();
        dialog.value?.style.removeProperty("user-select");
      },
      startSettle: (side, size, motion) => {
        stopAnimation();
        const element = dialog.value;
        if (element === null) {
          queueMicrotask(() => actor.send({ type: "SETTLED" }));
          return;
        }
        element.style.removeProperty("translate");
        setProgress("1");
        animateSpring(element, side, size, motion, () => actor.send({ type: "SETTLED" }));
      },
      finishSettle: () => {
        dialog.value?.style.removeProperty("translate");
        setProgress("1");
      },
      startDismiss: (side, size, motion) => {
        stopAnimation();
        const element = dialog.value;
        setProgress("0");
        if (element !== null && !prefersReducedMotion(element) && size > 0 && motion.from > 0.5) {
          element.style.translate = translateValue(side, size);
          animateSpring(element, side, size, motion, () => {});
        }
        open.value = false;
      },
      stopAnimation,
      clearPosition: (isOpen) => {
        dialog.value?.style.removeProperty("translate");
        setProgress(isOpen ? "1" : "0");
      },
    },
  });

  const dragging = useSelector(actor, (snapshot) => snapshot.matches({ gesture: { active: "dragging" } }));

  function onPointerdown(event: PointerEvent): void {
    const element = dialog.value;
    if (!open.value || !event.isPrimary || element === null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (!ownsTarget(element, event.target) || onBackdrop(element, event) || isIgnoredTarget(event.target)) return;
    const side = options.side();
    const size = sizeAlong(element, side);
    if (size <= 0) return;
    const point = axisPoint(side, event.clientX, event.clientY);
    const slop = event.pointerType === "mouse" ? DRAWER_PHYSICS.mouseSlop : DRAWER_PHYSICS.touchSlop;
    actor.send({
      type: "POINTER_DOWN",
      pointerId: event.pointerId,
      target: event.target,
      x: point.x,
      y: point.y,
      slop,
      side,
      size,
      time: event.timeStamp,
      dismissible: options.dismissible(),
    });
  }

  function onPointermove(event: PointerEvent): void {
    const { pointerId, side, originTarget } = actor.getSnapshot().context;
    if (event.pointerId !== pointerId) return;
    const coalesced = event.getCoalescedEvents?.();
    const samples = coalesced && coalesced.length > 0 ? coalesced : [event];
    for (const sample of samples) {
      tracker.add(sample.timeStamp, axisPoint(side, sample.clientX, sample.clientY).y);
    }
    const point = axisPoint(side, event.clientX, event.clientY);
    actor.send({
      type: "POINTER_MOVE",
      pointerId: event.pointerId,
      x: point.x,
      y: point.y,
      time: event.timeStamp,
      dismissible: options.dismissible(),
      reducedMotion: prefersReducedMotion(dialog.value),
      shouldYieldToScroll: (dy) => canYieldToScroll(originTarget, dialog.value, side, dy),
    });
  }

  function onTouchmove(event: TouchEvent): void {
    if (!event.cancelable) return;
    const snapshot = actor.getSnapshot();
    if (snapshot.matches({ gesture: { active: "dragging" } })) {
      event.preventDefault();
      return;
    }
    const touch = event.touches[0] ?? event.changedTouches[0];
    if (touch === undefined) return;
    const { side, originX, originY, originTarget } = snapshot.context;
    const point = axisPoint(side, touch.clientX, touch.clientY);
    const dx = point.x - originX;
    const dy = point.y - originY;
    if (Math.abs(dy) >= Math.abs(dx) && !canYieldToScroll(originTarget, dialog.value, side, dy)) {
      event.preventDefault();
    }
  }

  function onPointerup(event: PointerEvent): void {
    if (event.pointerId !== actor.getSnapshot().context.pointerId) return;
    actor.send({
      type: "POINTER_UP",
      pointerId: event.pointerId,
      time: event.timeStamp,
      velocity: tracker.velocity(event.timeStamp),
      dismissible: options.dismissible(),
      reducedMotion: prefersReducedMotion(dialog.value),
    });
  }

  function onPointercancel(event: PointerEvent): void {
    if (event.pointerId !== actor.getSnapshot().context.pointerId) return;
    actor.send({
      type: "POINTER_CANCEL",
      pointerId: event.pointerId,
      time: event.timeStamp,
      reducedMotion: prefersReducedMotion(dialog.value),
    });
  }

  watch(open, (shown) => {
    actor.send({ type: "OPEN_CHANGED", open: shown });
  });

  watch(options.side, () => {
    actor.send({ type: "SIDE_CHANGED", open: open.value });
  });

  onBeforeUnmount(() => {
    detachPointer();
    releaseCapture();
    stopAnimation();
    dialog.value?.style.removeProperty("user-select");
    dialog.value?.style.removeProperty("translate");
  });

  return {
    dragging,
    progress,
    onPointerdown,
    onExitComplete: () => {
      actor.send({ type: "EXIT_COMPLETE", open: open.value });
    },
  };
}

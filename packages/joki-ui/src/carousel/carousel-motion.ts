/* Viewport scroll-snap tracking, mouse/pen dragging with rubber-band overshoot, velocity
   projection, and critically/under-damped spring motion for JokiCarousel.

   Adapted from ui-sdk's carousel motion and motion primitives (https://github.com/vercel-labs/ui,
   packages/core/src/components/carousel/carousel-motion.ts and foundation/motion/*, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import type { CarouselAxis } from "./carousel-dom.js";
import { clamp, nearestPage } from "./carousel-layout.js";

const IGNORED_DRAG_TARGETS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-carousel-no-drag]';

const REST_TIMEOUT_MS = 120;
const FREE_DECELERATION_RATE = 0.998;
const PHYSICS = {
  response: 0.34,
  dampingRatio: 1,
  momentumDampingRatio: 0.88,
  projectionRate: 0.99,
  minFlingVelocity: 0.5,
  rubberBand: 0.55,
  mouseSlop: 4,
  penSlop: 8,
  velocityHorizon: 70,
  velocityStaleAfter: 40,
  maxVelocity: 8,
} as const;

export interface CarouselMotionOptions {
  readonly viewport: HTMLElement;
  readonly content: () => HTMLElement | null;
  readonly axis: () => CarouselAxis;
  readonly positions: () => readonly number[];
  readonly maxScroll: () => number;
  readonly viewportSize: () => number;
  readonly skipSnaps: () => boolean;
  readonly canDrag: () => boolean;
  readonly dragFree: () => boolean;
  readonly reducedMotion: () => boolean;
  readonly setSnapping: (snapping: boolean) => void;
  readonly onRelease: (visualIndex: number, event: PointerEvent) => void;
  readonly onScrollRest: (position: number, cause: { readonly touch: boolean; readonly event?: Event | undefined }) => void;
  readonly onDragChange: (dragging: boolean) => void;
  readonly onSettlingChange: (settling: boolean) => void;
  readonly onSettle: () => void;
  readonly onScroll: () => void;
}

function projectDistance(velocity: number, rate: number): number {
  return (velocity * rate) / (1 - rate);
}

function rubberBand(overshoot: number, dimension: number, coefficient: number): number {
  if (overshoot <= 0 || dimension <= 0) return 0;
  return (1 - 1 / ((overshoot * coefficient) / dimension + 1)) * dimension;
}

function chooseSnapTarget(
  extent: number,
  velocity: number,
  candidates: readonly number[],
  skipSnaps: boolean,
): number {
  const nearest = (value: number) => {
    let best = 0;
    for (let index = 1; index < candidates.length; index++) {
      if (Math.abs(candidates[index]! - value) < Math.abs(candidates[best]! - value)) {
        best = index;
      }
    }
    return best;
  };
  if (Math.abs(velocity) < PHYSICS.minFlingVelocity) {
    return nearest(extent);
  }
  const projected = extent + projectDistance(velocity, PHYSICS.projectionRate);
  let nextInDirection = -1;
  if (velocity > 0) {
    nextInDirection = candidates.findIndex((candidate) => candidate > extent + 0.5);
  } else {
    for (let index = candidates.length - 1; index >= 0; index--) {
      if (candidates[index]! < extent - 0.5) {
        nextInDirection = index;
        break;
      }
    }
  }
  let target = nearest(projected);
  const isBehind =
    velocity > 0 ? candidates[target]! <= extent + 0.5 : candidates[target]! >= extent - 0.5;
  if (isBehind && nextInDirection !== -1) {
    target = nextInDirection;
  }
  if (!skipSnaps && nextInDirection !== -1) {
    target = velocity > 0 ? Math.min(target, nextInDirection) : Math.max(target, nextInDirection);
  }
  return target;
}

function linearSlope(samples: readonly { readonly time: number; readonly position: number }[]): number {
  let meanTime = 0;
  let meanPosition = 0;
  for (const sample of samples) {
    meanTime += sample.time / samples.length;
    meanPosition += sample.position / samples.length;
  }
  let covariance = 0;
  let variance = 0;
  for (const sample of samples) {
    const dt = sample.time - meanTime;
    covariance += dt * (sample.position - meanPosition);
    variance += dt * dt;
  }
  return variance > 0 ? covariance / variance : 0;
}

function leastSquaresVelocity(samples: readonly { readonly time: number; readonly position: number }[]): number {
  if (samples.length < 2) return 0;
  if (samples.length < 4) return linearSlope(samples);
  const newest = samples[samples.length - 1]!.time;
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  let s4 = 0;
  let x0 = 0;
  let x1 = 0;
  let x2 = 0;
  for (const sample of samples) {
    const t = sample.time - newest;
    const x = sample.position;
    const t2 = t * t;
    s0 += 1;
    s1 += t;
    s2 += t2;
    s3 += t2 * t;
    s4 += t2 * t2;
    x0 += x;
    x1 += x * t;
    x2 += x * t2;
  }
  const determinant =
    s0 * (s2 * s4 - s3 * s3) - s1 * (s1 * s4 - s3 * s2) + s2 * (s1 * s3 - s2 * s2);
  if (Math.abs(determinant) < 1e-9) return linearSlope(samples);
  const numerator =
    s0 * (x1 * s4 - s3 * x2) - x0 * (s1 * s4 - s3 * s2) + s2 * (s1 * x2 - x1 * s2);
  return numerator / determinant;
}

function createVelocityTracker(capacity = 20) {
  const samples: { time: number; position: number }[] = [];
  return {
    add(time: number, position: number) {
      const last = samples[samples.length - 1];
      if (last !== undefined && time <= last.time) return;
      samples.push({ time, position });
      if (samples.length > capacity) samples.shift();
    },
    velocity(now: number): number {
      const newest = samples[samples.length - 1];
      if (samples.length < 2 || newest === undefined || now - newest.time > PHYSICS.velocityStaleAfter) {
        return 0;
      }
      const recent = samples.filter((sample) => newest.time - sample.time <= PHYSICS.velocityHorizon);
      return clamp(leastSquaresVelocity(recent), -PHYSICS.maxVelocity, PHYSICS.maxVelocity);
    },
    reset() {
      samples.length = 0;
    },
  };
}

function solveSpring(response: number, dampingRatio: number, displacement: number, velocity: number) {
  const omega = (2 * Math.PI) / (response * 1000);
  if (Math.abs(dampingRatio - 1) < 1e-6) {
    const b = velocity + omega * displacement;
    return {
      position: (t: number) => Math.exp(-omega * t) * (displacement + b * t),
      velocity: (t: number) => Math.exp(-omega * t) * (b - omega * (displacement + b * t)),
    };
  }
  const decay = dampingRatio * omega;
  const damped = omega * Math.sqrt(1 - dampingRatio * dampingRatio);
  const b = (velocity + decay * displacement) / damped;
  return {
    position: (t: number) =>
      Math.exp(-decay * t) * (displacement * Math.cos(damped * t) + b * Math.sin(damped * t)),
    velocity: (t: number) => {
      const cos = Math.cos(damped * t);
      const sin = Math.sin(damped * t);
      return (
        Math.exp(-decay * t) *
        ((b * damped - decay * displacement) * cos - (displacement * damped + decay * b) * sin)
      );
    },
  };
}

function settleTime(solver: ReturnType<typeof solveSpring>): number {
  for (let t = 0; t <= 10_000; t += 1) {
    if (Math.abs(solver.position(t)) <= 0.5 && Math.abs(solver.velocity(t)) <= 0.02) return t;
  }
  return 10_000;
}

function swallowNextClick(doc: Document): () => void {
  const timer = doc.defaultView?.setTimeout(cleanup, 0);
  function handler(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    cleanup();
  }
  function cleanup(): void {
    doc.removeEventListener("click", handler, true);
    if (timer !== undefined) doc.defaultView?.clearTimeout(timer);
  }
  doc.addEventListener("click", handler, true);
  return cleanup;
}

interface RunningSpring {
  frame: number;
  to: number;
  startTime: number;
  solver: ReturnType<typeof solveSpring>;
  duration: number;
}

export function createCarouselMotion(options: CarouselMotionOptions) {
  const { viewport } = options;
  const doc = viewport.ownerDocument;
  const view = doc.defaultView ?? window;

  let spring: RunningSpring | null = null;
  let pendingPosition: number | null = null;
  let moveFrame = 0;
  let overshoot = 0;
  let written: number | null = null;
  let writtenFrame = 0;
  let touching = false;
  let touched = false;
  let userScrolled = false;
  let restMissed = false;
  let restTimer = 0;
  let pointerId: number | null = null;
  let pointerType: "mouse" | "pen" = "mouse";
  let downX = 0;
  let downY = 0;
  let dragStartExtent = 0;
  let currentExtent = 0;
  let dragging = false;
  let settling = false;
  let mouseDragged = false;
  let offPointer: (() => void)[] = [];
  let cancelSwallowClick: (() => void) | undefined;
  let lastScrollEvent: Event | undefined;
  let destroyed = false;

  const tracker = createVelocityTracker();
  const supportsScrollEnd = "onscrollend" in viewport;

  function position(): number {
    const { vertical, rtl } = options.axis();
    if (vertical) return viewport.scrollTop;
    return rtl ? -viewport.scrollLeft : viewport.scrollLeft;
  }

  function writeOvershoot(amount: number): void {
    const content = options.content();
    if (content === null || (amount === 0 && overshoot === 0)) return;
    overshoot = amount;
    if (amount === 0) {
      content.style.removeProperty("translate");
      return;
    }
    const { vertical, rtl } = options.axis();
    const offset = `${Math.round(-amount * (rtl && !vertical ? -1 : 1) * 100) / 100}px`;
    content.style.translate = vertical ? `0 ${offset}` : `${offset} 0`;
  }

  function write(target: number): void {
    if (destroyed) return;
    const { vertical, rtl } = options.axis();
    const scroll = clamp(target, 0, options.maxScroll());
    currentExtent = target;
    if (vertical) {
      viewport.scrollTop = scroll;
    } else {
      viewport.scrollLeft = rtl ? -scroll : scroll;
    }
    // Record the browser-rounded scroll position and hold it for one frame so batched scroll
    // events from our own write or CSS order rotation are never mistaken for a user scroll.
    written = position();
    if (writtenFrame !== 0) view.cancelAnimationFrame(writtenFrame);
    writtenFrame = view.requestAnimationFrame(() => {
      writtenFrame = 0;
      written = null;
    });
    writeOvershoot(target - scroll);
    options.onScroll();
  }

  function setDragging(value: boolean): void {
    if (value === dragging) return;
    dragging = value;
    options.onDragChange(value);
  }

  function setSettling(value: boolean): void {
    if (value === settling) return;
    settling = value;
    options.onSettlingChange(value);
  }

  function stopSpring(): void {
    if (spring !== null) {
      view.cancelAnimationFrame(spring.frame);
      spring = null;
      setSettling(false);
    }
  }

  function isOnPage(): boolean {
    const at = position();
    return options.positions().some((candidate) => Math.abs(candidate - at) < 1);
  }

  function finishSpring(): void {
    spring = null;
    setSettling(false);
    if (!options.dragFree() || isOnPage()) {
      options.setSnapping(true);
    }
    options.onSettle();
  }

  function startSpring(
    from: number,
    to: number,
    velocity: number,
    dampingRatio: number,
    startTime: number,
  ): void {
    stopSpring();
    pendingPosition = null;
    const isStill = Math.abs(to - from) < 0.5 && Math.abs(velocity) < 0.01;
    if (isStill || options.reducedMotion()) {
      write(to);
      finishSpring();
      return;
    }
    options.setSnapping(false);
    setSettling(true);
    const solver = solveSpring(PHYSICS.response, dampingRatio, from - to, velocity);
    const duration = settleTime(solver);
    const running: RunningSpring = { frame: 0, to, startTime, solver, duration };
    const step = (now: number) => {
      if (spring !== running) return;
      const elapsed = now - running.startTime;
      if (elapsed >= running.duration) {
        write(running.to);
        finishSpring();
        return;
      }
      write(running.to + running.solver.position(Math.max(0, elapsed)));
      running.frame = view.requestAnimationFrame(step);
    };
    spring = running;
    running.frame = view.requestAnimationFrame(step);
  }

  function flushMove(): void {
    moveFrame = 0;
    if (pendingPosition === null) return;
    write(pendingPosition);
    pendingPosition = null;
  }

  function axisPoint(clientX: number, clientY: number): { readonly x: number; readonly y: number } {
    const { vertical, rtl } = options.axis();
    return {
      x: vertical ? clientX : clientY,
      y: vertical ? clientY : rtl ? -clientX : clientX,
    };
  }

  function constrainDragExtent(raw: number): number {
    const max = options.maxScroll();
    const dim = options.viewportSize();
    if (raw < 0) return -rubberBand(-raw, dim, PHYSICS.rubberBand);
    if (raw > max) return max + rubberBand(raw - max, dim, PHYSICS.rubberBand);
    return raw;
  }

  function onScroll(event: Event): void {
    const at = position();
    const isOwn = written !== null && Math.abs(at - written) <= 1;
    if (spring !== null || dragging || isOwn) return;
    written = null;
    userScrolled = true;
    lastScrollEvent = event;
    options.onScroll();
    // Always arm the rest fallback alongside scrollend so layout-induced scrolls that emit no
    // scrollend can never leave `userScrolled` wedged.
    view.clearTimeout(restTimer);
    restTimer = view.setTimeout(() => onRest(event), REST_TIMEOUT_MS);
  }

  function onRest(event?: Event): void {
    view.clearTimeout(restTimer);
    restTimer = 0;
    if (spring !== null || dragging || !userScrolled) return;
    if (touching) {
      restMissed = true;
      return;
    }
    userScrolled = false;
    const touch = touched;
    touched = false;
    currentExtent = position();
    options.onScrollRest(currentExtent, { touch, event: event ?? lastScrollEvent });
  }

  function onTouchStart(): void {
    touching = true;
    touched = true;
    restMissed = false;
    if (spring !== null) {
      stopSpring();
      currentExtent = position();
      userScrolled = true;
    }
  }

  function onTouchEnd(): void {
    touching = false;
    if (restMissed) {
      restMissed = false;
      onRest();
    }
  }

  function isIgnored(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest(IGNORED_DRAG_TARGETS) !== null;
  }

  function onPointerDown(event: PointerEvent): void {
    if (event.pointerType === "touch" || event.button !== 0 || pointerId !== null) return;
    if (!options.canDrag() || isIgnored(event.target) || options.positions().length === 0) return;

    const pt = axisPoint(event.clientX, event.clientY);
    pointerId = event.pointerId;
    pointerType = event.pointerType === "pen" ? "pen" : "mouse";
    downX = pt.x;
    downY = pt.y;
    mouseDragged = false;

    if (spring !== null) {
      stopSpring();
      dragStartExtent = currentExtent;
    } else {
      dragStartExtent = position();
      currentExtent = dragStartExtent;
    }

    viewport.style.userSelect = "none";
    tracker.reset();
    tracker.add(event.timeStamp, pt.y);

    const onMove = (e: PointerEvent) => onPointerMove(e);
    const onUp = (e: PointerEvent) => onPointerUp(e);
    doc.addEventListener("pointermove", onMove, true);
    doc.addEventListener("pointerup", onUp, true);
    doc.addEventListener("pointercancel", onUp, true);
    offPointer = [
      () => doc.removeEventListener("pointermove", onMove, true),
      () => doc.removeEventListener("pointerup", onUp, true),
      () => doc.removeEventListener("pointercancel", onUp, true),
    ];
  }

  function onPointerMove(event: PointerEvent): void {
    if (event.pointerId !== pointerId) return;
    const coalesced = event.getCoalescedEvents?.();
    const samples = coalesced !== undefined && coalesced.length > 0 ? coalesced : [event];
    for (const sample of samples) {
      tracker.add(sample.timeStamp, axisPoint(sample.clientX, sample.clientY).y);
    }
    const pt = axisPoint(event.clientX, event.clientY);
    const dx = pt.x - downX;
    const dy = pt.y - downY;

    if (!dragging) {
      const slop = pointerType === "pen" ? PHYSICS.penSlop : PHYSICS.mouseSlop;
      if (Math.hypot(dx, dy) < slop) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        cancelPendingPointer();
        return;
      }
      downY = pt.y;
      setDragging(true);
      options.setSnapping(false);
      mouseDragged = true;
      doc.getSelection()?.removeAllRanges();
      try {
        viewport.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic events have no active pointer to capture.
      }
    }

    const nextExtent = constrainDragExtent(dragStartExtent - (pt.y - downY));
    pendingPosition = nextExtent;
    if (moveFrame === 0) {
      moveFrame = view.requestAnimationFrame(flushMove);
    }
  }

  function cancelPendingPointer(): void {
    pointerId = null;
    for (const off of offPointer) off();
    offPointer = [];
    viewport.style.removeProperty("user-select");
  }

  function onPointerUp(event: PointerEvent): void {
    if (event.pointerId !== pointerId) return;
    const wasDragging = dragging;
    const didDrag = mouseDragged;
    cancelPendingPointer();
    if (moveFrame !== 0) {
      view.cancelAnimationFrame(moveFrame);
      flushMove();
    }
    if (!wasDragging) return;

    setDragging(false);
    const fingerVelocity =
      event.type === "pointercancel" ? 0 : tracker.velocity(event.timeStamp);
    const extentVelocity = -fingerVelocity;
    const candidates = options.positions();
    if (candidates.length === 0) {
      options.setSnapping(true);
      return;
    }

    if (options.dragFree()) {
      const target = clamp(
        currentExtent + projectDistance(extentVelocity, FREE_DECELERATION_RATE),
        0,
        options.maxScroll(),
      );
      const index = Math.max(
        0,
        nearestPage(
          candidates.map((p) => ({ position: p })),
          target,
        ),
      );
      startSpring(currentExtent, target, extentVelocity, 1, event.timeStamp);
      options.onRelease(index, event);
    } else {
      const targetIndex = chooseSnapTarget(
        currentExtent,
        extentVelocity,
        candidates,
        options.skipSnaps(),
      );
      const to = candidates[targetIndex]!;
      const damping =
        Math.abs(extentVelocity) >= PHYSICS.minFlingVelocity
          ? PHYSICS.momentumDampingRatio
          : PHYSICS.dampingRatio;
      startSpring(currentExtent, to, extentVelocity, damping, event.timeStamp);
      options.onRelease(targetIndex, event);
    }

    if (didDrag) {
      cancelSwallowClick?.();
      cancelSwallowClick = swallowNextClick(doc);
    }
  }

  const onDragStart = (event: DragEvent) => {
    if (options.canDrag()) event.preventDefault();
  };
  const onScrollEnd = (event: Event) => onRest(event);

  viewport.addEventListener("scroll", onScroll, { passive: true });
  if (supportsScrollEnd) {
    viewport.addEventListener("scrollend", onScrollEnd);
  }
  viewport.addEventListener("touchstart", onTouchStart, { passive: true });
  viewport.addEventListener("touchend", onTouchEnd, { passive: true });
  viewport.addEventListener("touchcancel", onTouchEnd, { passive: true });
  viewport.addEventListener("pointerdown", onPointerDown);
  viewport.addEventListener("dragstart", onDragStart);

  function isPointerHeld(): boolean {
    return touching || dragging || pointerId !== null;
  }

  function isHeld(): boolean {
    return isPointerHeld() || userScrolled;
  }

  return {
    position,
    isPointerHeld,
    isHeld,
    isMoving: () => isHeld() || spring !== null,

    moveTo(visualIndex: number, moveOptions: { readonly animate?: boolean } = {}): void {
      const candidates = options.positions();
      if (destroyed || visualIndex < 0 || visualIndex >= candidates.length) return;
      if (isPointerHeld()) return;
      userScrolled = false;
      view.clearTimeout(restTimer);
      restTimer = 0;
      const to = candidates[visualIndex]!;
      if (moveOptions.animate === false) {
        stopSpring();
        write(to);
        options.setSnapping(true);
        return;
      }
      const now = performance.now();
      const from =
        spring !== null ? spring.to + spring.solver.position(Math.max(0, now - spring.startTime)) : position();
      const velocity =
        spring !== null ? spring.solver.velocity(Math.max(0, now - spring.startTime)) : 0;
      startSpring(from, to, velocity, PHYSICS.dampingRatio, now);
    },

    shift(from: number, delta: number): void {
      if (destroyed) return;
      if (spring !== null) {
        spring.to += delta;
      }
      write(from + delta);
    },

    destroy(): void {
      destroyed = true;
      stopSpring();
      if (moveFrame !== 0) {
        view.cancelAnimationFrame(moveFrame);
        moveFrame = 0;
      }
      if (writtenFrame !== 0) {
        view.cancelAnimationFrame(writtenFrame);
        writtenFrame = 0;
      }
      view.clearTimeout(restTimer);
      viewport.removeEventListener("scroll", onScroll);
      if (supportsScrollEnd) {
        viewport.removeEventListener("scrollend", onScrollEnd);
      }
      viewport.removeEventListener("touchstart", onTouchStart);
      viewport.removeEventListener("touchend", onTouchEnd);
      viewport.removeEventListener("touchcancel", onTouchEnd);
      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("dragstart", onDragStart);
      cancelPendingPointer();
      cancelSwallowClick?.();
      cancelSwallowClick = undefined;
      if (dragging) {
        dragging = false;
        options.onDragChange(false);
      }
      options.content()?.style.removeProperty("translate");
    },
  };
}

export type CarouselMotion = ReturnType<typeof createCarouselMotion>;

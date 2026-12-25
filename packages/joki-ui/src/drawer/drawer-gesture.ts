/* Swipe gesture physics, axis projection, velocity tracking, rubber-band resistance, and critically/under-damped
   spring solver for JokiDrawer.

   Adapted from ui-sdk's motion and sheet-axis modules (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/motion/{velocity,projection,rubber-band,spring,physics,curves}.ts and
   packages/core/src/foundation/popups/sheet-axis.ts, commit c4d98a8). ui-sdk is Copyright 2026 Vercel, Inc.,
   licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import type { JokiDrawerSide } from "./drawer-context.js";

export const DRAWER_PHYSICS = {
  response: 0.34,
  dampingRatio: 1,
  momentumDampingRatio: 0.88,
  projectionRate: 0.99,
  minFlingVelocity: 0.5,
  rubberBand: 1.9,
  rubberBandDimension: 24,
  touchSlop: 8,
  mouseSlop: 4,
  velocityHorizon: 70,
  velocityStaleAfter: 40,
  maxVelocity: 8,
} as const;

function isVertical(side: JokiDrawerSide): boolean {
  return side === "bottom" || side === "top";
}

function towardEdge(side: JokiDrawerSide): 1 | -1 {
  return side === "bottom" || side === "right" ? 1 : -1;
}

export function axisPoint(side: JokiDrawerSide, clientX: number, clientY: number): { readonly x: number; readonly y: number } {
  const vertical = isVertical(side);
  return {
    x: vertical ? clientX : clientY,
    y: (vertical ? clientY : clientX) * towardEdge(side),
  };
}

export function translateValue(side: JokiDrawerSide, offset: number): string {
  const value = `${Math.round(offset * towardEdge(side) * 100) / 100}px`;
  return isVertical(side) ? `0 ${value}` : `${value} 0`;
}

export function sizeAlong(element: HTMLElement, side: JokiDrawerSide): number {
  return isVertical(side) ? element.offsetHeight : element.offsetWidth;
}

export function currentExtent(element: HTMLElement, side: JokiDrawerSide, size: number): number {
  const translate = element.ownerDocument.defaultView?.getComputedStyle(element).translate;
  if (!translate || translate === "none") return size;
  const parts = translate.trim().split(/\s+/);
  const token = isVertical(side) ? (parts[1] ?? "0") : (parts[0] ?? "0");
  const px = Number.parseFloat(token);
  if (!Number.isFinite(px)) return size;
  return size - px * towardEdge(side);
}

export function progressOf(extent: number, size: number): string {
  if (size <= 0) return extent > 0 ? "1" : "0";
  const clamped = Math.max(0, Math.min(1, extent / size));
  return String(Math.round(clamped * 10_000) / 10_000);
}

function isRtl(element: Element): boolean {
  return element.ownerDocument.defaultView?.getComputedStyle(element).direction === "rtl";
}

export function scrollEdgesAt(
  target: EventTarget | null,
  sheet: HTMLElement,
  side: JokiDrawerSide,
): { readonly atStart: boolean; readonly atEnd: boolean } | null {
  const view = sheet.ownerDocument.defaultView;
  if (!view || !(target instanceof Element) || !sheet.contains(target)) return null;
  const vertical = isVertical(side);
  for (let node: Element | null = target; node && node !== sheet.parentElement; node = node.parentElement) {
    if (!(node instanceof HTMLElement)) continue;
    const scrollable = vertical
      ? node.scrollHeight > node.clientHeight + 1
      : node.scrollWidth > node.clientWidth + 1;
    if (!scrollable) continue;
    const style = view.getComputedStyle(node);
    const overflow = vertical ? style.overflowY : style.overflowX;
    if (!/auto|scroll/.test(overflow)) continue;
    if (vertical) {
      const max = node.scrollHeight - node.clientHeight;
      const position = side === "bottom" ? node.scrollTop : max - node.scrollTop;
      return { atStart: position <= 0.5, atEnd: position >= max - 1 };
    }
    const max = node.scrollWidth - node.clientWidth;
    const left = Math.abs(node.scrollLeft);
    const fromLeft = isRtl(node) ? max - left : left;
    const position = side === "right" ? fromLeft : max - fromLeft;
    return { atStart: position <= 0.5, atEnd: position >= max - 1 };
  }
  return null;
}

function rubberBand(overshoot: number, dimension: number, coefficient: number): number {
  if (overshoot <= 0) return 0;
  return (1 - 1 / ((overshoot * coefficient) / dimension + 1)) * dimension;
}

function rubberBandInverse(shown: number, dimension: number, coefficient: number): number {
  if (shown <= 0) return 0;
  const ratio = Math.min(shown / dimension, 0.999999);
  return ((1 / (1 - ratio) - 1) * dimension) / coefficient;
}

export function constrainExtent(fingerExtent: number, size: number, dismissible: boolean): number {
  const { rubberBand: coefficient, rubberBandDimension: dimension } = DRAWER_PHYSICS;
  if (fingerExtent > size) {
    return size + rubberBand(fingerExtent - size, dimension, coefficient);
  }
  if (dismissible) return Math.max(0, fingerExtent);
  if (fingerExtent < size) {
    return size - rubberBand(size - fingerExtent, dimension, coefficient);
  }
  return fingerExtent;
}

export function unconstrainExtent(extent: number, size: number, dismissible: boolean): number {
  const { rubberBand: coefficient, rubberBandDimension: dimension } = DRAWER_PHYSICS;
  if (extent > size) {
    return size + rubberBandInverse(extent - size, dimension, coefficient);
  }
  if (!dismissible && extent < size) {
    return size - rubberBandInverse(size - extent, dimension, coefficient);
  }
  return extent;
}

export function bandSlope(extent: number, size: number, dismissible: boolean): number {
  const { rubberBand: coefficient, rubberBandDimension: dimension } = DRAWER_PHYSICS;
  const overshoot = extent > size ? extent - size : !dismissible && extent < size ? size - extent : 0;
  if (overshoot <= 0) return 1;
  const remaining = 1 - Math.min(overshoot / dimension, 0.999999);
  return coefficient * remaining * remaining;
}

export function shouldDismiss(extent: number, size: number, extentVelocity: number): boolean {
  if (size <= 0) return false;
  if (Math.abs(extentVelocity) < DRAWER_PHYSICS.minFlingVelocity) {
    return extent < size / 2;
  }
  const projected = extent + (extentVelocity * DRAWER_PHYSICS.projectionRate) / (1 - DRAWER_PHYSICS.projectionRate);
  if (extentVelocity < 0) {
    return projected < size / 2 || extent < size - 0.5;
  }
  return projected < size / 2 && extent <= 0.5;
}

function linearSlope(samples: readonly { time: number; position: number }[]): number {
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

function leastSquaresVelocity(samples: readonly { time: number; position: number }[]): number {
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
  const determinant = s0 * (s2 * s4 - s3 * s3) - s1 * (s1 * s4 - s3 * s2) + s2 * (s1 * s3 - s2 * s2);
  if (Math.abs(determinant) < 1e-9) return linearSlope(samples);
  const numerator = s0 * (x1 * s4 - s3 * x2) - x0 * (s1 * s4 - s3 * s2) + s2 * (s1 * x2 - x1 * s2);
  return numerator / determinant;
}

export function createVelocityTracker(capacity = 20) {
  const samples: { time: number; position: number }[] = [];

  return {
    add(time: number, position: number) {
      const last = samples[samples.length - 1];
      if (last !== undefined && time <= last.time) return;
      samples.push({ time, position });
      if (samples.length > capacity) samples.shift();
    },
    velocity(now: number) {
      const newest = samples[samples.length - 1];
      if (samples.length < 2 || newest === undefined || now - newest.time > DRAWER_PHYSICS.velocityStaleAfter) {
        return 0;
      }
      const recent = samples.filter((sample) => newest.time - sample.time <= DRAWER_PHYSICS.velocityHorizon);
      const slope = leastSquaresVelocity(recent);
      return Math.max(-DRAWER_PHYSICS.maxVelocity, Math.min(DRAWER_PHYSICS.maxVelocity, slope));
    },
    reset() {
      samples.length = 0;
    },
  };
}

export function solveSpring(response: number, dampingRatio: number, displacement: number, velocity: number) {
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
    position: (t: number) => Math.exp(-decay * t) * (displacement * Math.cos(damped * t) + b * Math.sin(damped * t)),
    velocity: (t: number) => {
      const cos = Math.cos(damped * t);
      const sin = Math.sin(damped * t);
      return (
        Math.exp(-decay * t) * ((b * damped - decay * displacement) * cos - (displacement * damped + decay * b) * sin)
      );
    },
  };
}

export function settleTime(solver: ReturnType<typeof solveSpring>): number {
  for (let t = 0; t <= 10_000; t += 1) {
    if (Math.abs(solver.position(t)) <= 0.5 && Math.abs(solver.velocity(t)) <= 0.02) return t;
  }
  return 10_000;
}

export function sampleTranslate(
  side: JokiDrawerSide,
  size: number,
  to: number,
  solver: ReturnType<typeof solveSpring>,
  duration: number,
): string[] {
  const frames: string[] = [];
  const step = 1000 / 60;
  for (let elapsed = 0; elapsed < duration; elapsed += step) {
    frames.push(translateValue(side, size - (to + solver.position(elapsed))));
  }
  frames.push(translateValue(side, size - to));
  return frames;
}

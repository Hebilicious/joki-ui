/* Swipe gesture physics, axis projection, velocity tracking, rubber-band resistance, and critically/under-damped
   spring solver for JokiDrawer.

   Adapted from ui-sdk's motion and sheet-axis modules (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/motion/{velocity,projection,rubber-band,spring,physics,curves}.ts and
   packages/core/src/foundation/popups/sheet-axis.ts, commit c4d98a8). ui-sdk is Copyright 2026 Vercel, Inc.,
   licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import type { JokiDrawerSide } from "./drawer-context.js";

export interface DrawerPhysics {
  readonly response: number;
  readonly dampingRatio: number;
  readonly momentumDampingRatio: number;
  readonly projectionRate: number;
  readonly minFlingVelocity: number;
  readonly rubberBand: number;
  readonly rubberBandDimension: number;
  readonly touchSlop: number;
  readonly mouseSlop: number;
  readonly velocityHorizon: number;
  readonly velocityStaleAfter: number;
  readonly maxVelocity: number;
}

export const DRAWER_PHYSICS: DrawerPhysics = {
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
};

export interface AxisPoint {
  readonly x: number;
  readonly y: number;
}

export interface SpringSolver {
  position(elapsedMs: number): number;
  velocity(elapsedMs: number): number;
}

export interface VelocityTracker {
  add(time: number, position: number): void;
  velocity(now: number): number;
  reset(): void;
}

export interface ScrollEdges {
  readonly atStart: boolean;
  readonly atEnd: boolean;
}

export function isVertical(side: JokiDrawerSide): boolean {
  return side === "bottom" || side === "top";
}

function towardEdge(side: JokiDrawerSide): 1 | -1 {
  return side === "bottom" || side === "right" ? 1 : -1;
}

export function axisPoint(side: JokiDrawerSide, clientX: number, clientY: number): AxisPoint {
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

export function progressOf(extent: number, size: number): string {
  if (size <= 0) return extent > 0 ? "1" : "0";
  const clamped = Math.max(0, Math.min(1, extent / size));
  return String(Math.round(clamped * 10_000) / 10_000);
}

function isRtl(element: Element): boolean {
  const view = element.ownerDocument.defaultView;
  return view?.getComputedStyle(element).direction === "rtl";
}

export function scrollEdgesAt(target: EventTarget | null, sheet: HTMLElement, side: JokiDrawerSide): ScrollEdges | null {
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

export function rubberBand(overshoot: number, dimension: number, coefficient: number): number {
  if (overshoot <= 0) return 0;
  return (1 - 1 / ((overshoot * coefficient) / dimension + 1)) * dimension;
}

export function rubberBandInverse(shown: number, dimension: number, coefficient: number): number {
  if (shown <= 0) return 0;
  const ratio = Math.min(shown / dimension, 0.999999);
  return ((1 / (1 - ratio) - 1) * dimension) / coefficient;
}

function rubberBandSlope(overshoot: number, dimension: number, coefficient: number): number {
  if (overshoot <= 0) return 1;
  const base = (overshoot * coefficient) / dimension + 1;
  return coefficient / (base * base);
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
  return rubberBandSlope(rubberBandInverse(overshoot, dimension, coefficient), dimension, coefficient);
}

export function projectDistance(velocity: number, rate: number): number {
  return (velocity * rate) / (1 - rate);
}

export function shouldDismiss(extent: number, size: number, extentVelocity: number): boolean {
  if (size <= 0) return false;
  if (Math.abs(extentVelocity) < DRAWER_PHYSICS.minFlingVelocity) {
    return extent < size / 2;
  }
  if (extentVelocity < 0) {
    const projected = extent + projectDistance(extentVelocity, DRAWER_PHYSICS.projectionRate);
    return projected < size / 2 || extent < size - 0.5;
  }
  const projected = extent + projectDistance(extentVelocity, DRAWER_PHYSICS.projectionRate);
  return projected < size / 2 && extent <= 0.5;
}

function linearSlope(times: Float64Array, positions: Float64Array, count: number): number {
  let meanTime = 0;
  let meanPosition = 0;
  for (let index = 0; index < count; index++) {
    meanTime += (times[index] ?? 0) / count;
    meanPosition += (positions[index] ?? 0) / count;
  }
  let covariance = 0;
  let variance = 0;
  for (let index = 0; index < count; index++) {
    const dt = (times[index] ?? 0) - meanTime;
    covariance += dt * ((positions[index] ?? 0) - meanPosition);
    variance += dt * dt;
  }
  return variance > 0 ? covariance / variance : 0;
}

function leastSquaresVelocity(times: Float64Array, positions: Float64Array, count: number): number {
  if (count < 2) return 0;
  if (count < 4) return linearSlope(times, positions, count);
  const newest = times[count - 1] ?? 0;
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  let s4 = 0;
  let x0 = 0;
  let x1 = 0;
  let x2 = 0;
  for (let index = 0; index < count; index++) {
    const t = (times[index] ?? 0) - newest;
    const x = positions[index] ?? 0;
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
  if (Math.abs(determinant) < 1e-9) return linearSlope(times, positions, count);
  const numerator = s0 * (x1 * s4 - s3 * x2) - x0 * (s1 * s4 - s3 * s2) + s2 * (s1 * x2 - x1 * s2);
  return numerator / determinant;
}

export function createVelocityTracker(capacity = 20): VelocityTracker {
  const times = new Float64Array(capacity);
  const positions = new Float64Array(capacity);
  const windowTimes = new Float64Array(capacity);
  const windowPositions = new Float64Array(capacity);
  let count = 0;
  let newestIndex = -1;

  return {
    add(time, position) {
      if (count > 0 && time <= (times[newestIndex] ?? -Infinity)) return;
      newestIndex = (newestIndex + 1) % capacity;
      times[newestIndex] = time;
      positions[newestIndex] = position;
      count = Math.min(count + 1, capacity);
    },
    velocity(now) {
      if (count < 2) return 0;
      const newest = times[newestIndex] ?? 0;
      if (now - newest > DRAWER_PHYSICS.velocityStaleAfter) return 0;
      let windowCount = 0;
      for (let age = count - 1; age >= 0; age--) {
        const index = (newestIndex - age + capacity) % capacity;
        const sampleTime = times[index] ?? 0;
        if (newest - sampleTime > DRAWER_PHYSICS.velocityHorizon) continue;
        windowTimes[windowCount] = sampleTime;
        windowPositions[windowCount] = positions[index] ?? 0;
        windowCount++;
      }
      const fitted = leastSquaresVelocity(windowTimes, windowPositions, windowCount);
      return Math.max(-DRAWER_PHYSICS.maxVelocity, Math.min(DRAWER_PHYSICS.maxVelocity, fitted));
    },
    reset() {
      count = 0;
      newestIndex = -1;
    },
  };
}

export function solveSpring(response: number, dampingRatio: number, displacement: number, velocity: number): SpringSolver {
  const omega = (2 * Math.PI) / (response * 1000);
  if (Math.abs(dampingRatio - 1) < 1e-6) {
    const b = velocity + omega * displacement;
    return {
      position: (t) => Math.exp(-omega * t) * (displacement + b * t),
      velocity: (t) => Math.exp(-omega * t) * (b - omega * (displacement + b * t)),
    };
  }
  if (dampingRatio < 1) {
    const decay = dampingRatio * omega;
    const damped = omega * Math.sqrt(1 - dampingRatio * dampingRatio);
    const b = (velocity + decay * displacement) / damped;
    return {
      position: (t) => Math.exp(-decay * t) * (displacement * Math.cos(damped * t) + b * Math.sin(damped * t)),
      velocity: (t) => {
        const cos = Math.cos(damped * t);
        const sin = Math.sin(damped * t);
        return Math.exp(-decay * t) * ((b * damped - decay * displacement) * cos - (displacement * damped + decay * b) * sin);
      },
    };
  }
  const root = Math.sqrt(dampingRatio * dampingRatio - 1);
  const fast = -omega * (dampingRatio + root);
  const slow = -omega * (dampingRatio - root);
  const slowWeight = (velocity - fast * displacement) / (slow - fast);
  const fastWeight = displacement - slowWeight;
  return {
    position: (t) => slowWeight * Math.exp(slow * t) + fastWeight * Math.exp(fast * t),
    velocity: (t) => slowWeight * slow * Math.exp(slow * t) + fastWeight * fast * Math.exp(fast * t),
  };
}

export function settleTime(solver: SpringSolver): number {
  for (let t = 0; t <= 10_000; t += 1) {
    if (Math.abs(solver.position(t)) <= 0.5 && Math.abs(solver.velocity(t)) <= 0.02) return t;
  }
  return 10_000;
}

export function springLinearEasing(solver: SpringSolver, from: number, to: number, duration: number): string {
  const distance = to - from;
  if (Math.abs(distance) < 1e-6) return "linear";
  const stops: string[] = [];
  const step = 1000 / 120;
  for (let t = 0; t < duration; t += step) {
    stops.push(String(Math.round((1 + solver.position(t) / distance) * 10_000) / 10_000));
  }
  stops.push("1");
  return `linear(${stops.join(", ")})`;
}

export function sampleTranslate(
  side: JokiDrawerSide,
  size: number,
  to: number,
  solver: SpringSolver,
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

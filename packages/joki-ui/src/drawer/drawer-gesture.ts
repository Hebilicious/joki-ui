/* Swipe gesture physics, axis projection, velocity tracking, rubber-band resistance, and critically/under-damped
   spring solver for JokiDrawer.

   Adapted from ui-sdk's motion and sheet-axis modules (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/motion/{velocity,projection,rubber-band,spring,physics,curves}.ts and
   packages/core/src/foundation/popups/sheet-axis.ts, commit c4d98a8). ui-sdk is Copyright 2026 Vercel, Inc.,
   licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { createVelocityTracker, rubberBand, settleTime, solveSpring } from "../shared/motion.js";
import type { JokiDrawerSide } from "./drawer-context.js";

export { createVelocityTracker, settleTime, solveSpring };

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

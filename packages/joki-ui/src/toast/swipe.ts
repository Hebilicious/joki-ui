/* Swipe geometry, resistance, velocity dismissal, and selectable-text hit testing for toasts.

   The directional mapping, logarithmic opposite-axis resistance, 8px slop, 40px threshold,
   0.3px/ms flick rule and caret text-hit check follow ui-sdk's swipe helpers
   (https://github.com/vercel-labs/ui, packages/core/src/components/toast/{swipe,toast-dom}.ts,
   commit c4d98a8). ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License,
   Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import type { ToastAlign, ToastSide } from "./toaster.js";

export type SwipeDirection = "up" | "down" | "left" | "right";
export type SwipeAxis = "x" | "y";

export const SWIPE_SLOP = 8;
export const SWIPE_THRESHOLD = 40;
export const SWIPE_FLICK_VELOCITY = 0.3;

export function swipeDirections(side: ToastSide, align: ToastAlign, rtl: boolean): readonly SwipeDirection[] {
  const directions: SwipeDirection[] = [side === "top" ? "up" : "down"];
  if (align === "end") directions.push(rtl ? "left" : "right");
  if (align === "start") directions.push(rtl ? "right" : "left");
  return directions;
}

export function alongDirection(direction: SwipeDirection, x: number, y: number): number {
  if (direction === "up") return -y;
  if (direction === "down") return y;
  return direction === "left" ? -x : x;
}

function resist(distance: number): number {
  return Math.sign(distance) * 4 * Math.log1p(Math.abs(distance) / 4);
}

export function swipeAxis(dx: number, dy: number, directions: readonly SwipeDirection[]): SwipeAxis | null | undefined {
  if (Math.hypot(dx, dy) < SWIPE_SLOP) return undefined;
  const axis: SwipeAxis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
  const allowed =
    axis === "x"
      ? directions.includes("left") || directions.includes("right")
      : directions.includes("up") || directions.includes("down");
  return allowed ? axis : null;
}

export function swipeOffset(
  dx: number,
  dy: number,
  axis: SwipeAxis,
  directions: readonly SwipeDirection[],
): { readonly x: number; readonly y: number } {
  const constrain = (value: number, negative: SwipeDirection, positive: SwipeDirection): number =>
    (value < 0 && directions.includes(negative)) || (value > 0 && directions.includes(positive))
      ? value
      : resist(value);
  return axis === "x" ? { x: constrain(dx, "left", "right"), y: 0 } : { x: 0, y: constrain(dy, "up", "down") };
}

export function swipeOutcome(input: {
  readonly x: number;
  readonly y: number;
  readonly velocityX: number;
  readonly velocityY: number;
  readonly directions: readonly SwipeDirection[];
}): SwipeDirection | null {
  for (const direction of input.directions) {
    const distance = alongDirection(direction, input.x, input.y);
    const speed = alongDirection(direction, input.velocityX, input.velocityY);
    if (distance >= SWIPE_THRESHOLD || (distance > SWIPE_SLOP && speed >= SWIPE_FLICK_VELOCITY)) {
      return direction;
    }
  }
  return null;
}

export function isTextTarget(event: PointerEvent): boolean {
  const target = event.target;
  if (!(target instanceof Node)) return false;
  const doc = target.ownerDocument;
  if (!doc) return false;
  const { clientX: x, clientY: y } = event;
  const caretNode =
    doc.caretPositionFromPoint?.(x, y)?.offsetNode ??
    (typeof doc.caretRangeFromPoint === "function" ? doc.caretRangeFromPoint(x, y)?.startContainer : undefined);
  if (!caretNode || caretNode.nodeType !== Node.TEXT_NODE) return false;
  // `user-select: auto` inherits from ancestors, which Firefox does not resolve on the immediate parent alone.
  for (let el = caretNode.parentElement; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    const select = style.userSelect || style.webkitUserSelect;
    if (select === "none") return false;
    if (select && select !== "auto") break;
  }
  const range = doc.createRange();
  range.selectNodeContents(caretNode);
  return Array.from(range.getClientRects()).some(
    (rect) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom,
  );
}

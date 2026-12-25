/* Pure scroll-area geometry, visibility, and stick-to-end rules.

   Adapted from ui-sdk's scroll-area model (https://github.com/vercel-labs/ui,
   packages/core/src/components/scroll-area/scroll-area-model.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

export type ScrollAreaType = "auto" | "always" | "scroll" | "hover";

export type ScrollAreaOrientation = "vertical" | "horizontal";

export type ScrollAreaAxis = "x" | "y";

export interface AxisMetrics {
  position: number;
  client: number;
  scroll: number;
}

export interface AxisEdges {
  readonly before: number;
  readonly after: number;
  readonly atStart: boolean;
  readonly atEnd: boolean;
  readonly progress: number;
}

export interface ThumbGeometry {
  readonly size: number;
  readonly offset: number;
}

export interface ScrollbarSignals {
  readonly overflow: boolean;
  readonly hovering: boolean;
  readonly scrolling: boolean;
  readonly dragging: boolean;
}

export const EDGE_TOLERANCE = 1;
export const MIN_THUMB_SIZE = 16;
export const PAGE_FRACTION = 0.875;
export const SCROLL_END_DELAY_MS = 150;
export const DEFAULT_HIDE_DELAY_MS = 600;

export function axisOf(orientation: ScrollAreaOrientation | undefined): ScrollAreaAxis {
  return orientation === "horizontal" ? "x" : "y";
}

export function normalizeOrientation(
  orientation: ScrollAreaOrientation | undefined,
): ScrollAreaOrientation {
  return orientation === "horizontal" ? "horizontal" : "vertical";
}

export function normalizeHideDelay(delay: number | undefined): number {
  return typeof delay === "number" && Number.isFinite(delay) && delay >= 0
    ? delay
    : DEFAULT_HIDE_DELAY_MS;
}

export function mainAxis({
  overflowX,
  overflowY,
}: {
  readonly overflowX: boolean;
  readonly overflowY: boolean;
}): ScrollAreaAxis {
  return overflowX && !overflowY ? "x" : "y";
}

export function maxScroll({ client, scroll }: Readonly<AxisMetrics>): number {
  return Math.max(0, scroll - client);
}

export function overflows(metrics: Readonly<AxisMetrics>): boolean {
  return maxScroll(metrics) >= EDGE_TOLERANCE;
}

export function clampedPosition(metrics: Readonly<AxisMetrics>): number {
  return Math.min(Math.max(metrics.position, 0), maxScroll(metrics));
}

export function edgesOf(metrics: Readonly<AxisMetrics>): AxisEdges {
  const max = maxScroll(metrics);
  const position = clampedPosition(metrics);
  const before = max < EDGE_TOLERANCE ? 0 : position;
  const after = max < EDGE_TOLERANCE ? 0 : max - position;
  return {
    before,
    after,
    atStart: before < EDGE_TOLERANCE,
    atEnd: after < EDGE_TOLERANCE,
    progress: max < EDGE_TOLERANCE ? 0 : position / max,
  };
}

export function thumbGeometry(metrics: Readonly<AxisMetrics>, track: number): ThumbGeometry {
  if (track <= 0 || metrics.scroll <= 0) {
    return { size: 0, offset: 0 };
  }
  const size = Math.min(track, Math.max(MIN_THUMB_SIZE, (track * metrics.client) / metrics.scroll));
  const max = maxScroll(metrics);
  const offset = max <= 0 ? 0 : ((track - size) * clampedPosition(metrics)) / max;
  return { size, offset };
}

export function draggedPosition(
  start: number,
  delta: number,
  metrics: Readonly<AxisMetrics>,
  track: number,
): number {
  const { size } = thumbGeometry(metrics, track);
  const travel = track - size;
  if (travel <= 0) {
    return start;
  }
  const max = maxScroll(metrics);
  return Math.min(Math.max(start + (delta / travel) * max, 0), max);
}

export function positionAt(point: number, metrics: Readonly<AxisMetrics>, track: number): number {
  const { size } = thumbGeometry(metrics, track);
  const travel = track - size;
  if (travel <= 0) {
    return 0;
  }
  const ratio = Math.min(Math.max((point - size / 2) / travel, 0), 1);
  return ratio * maxScroll(metrics);
}

export function pageDirection(point: number, thumb: ThumbGeometry): -1 | 0 | 1 {
  if (point < thumb.offset) return -1;
  if (point > thumb.offset + thumb.size) return 1;
  return 0;
}

export function pageLength(client: number): number {
  return Math.max(1, Math.round(client * PAGE_FRACTION));
}

export function wheelPixels(
  delta: number,
  mode: number,
  lineHeight: number,
  page: number,
): number {
  if (mode === 1) return delta * lineHeight;
  if (mode === 2) return delta * page;
  return delta;
}

export function scrollbarShown(type: ScrollAreaType, signals: ScrollbarSignals): boolean {
  if (type === "always") return true;
  if (!signals.overflow) return false;
  if (type === "auto" || signals.dragging || signals.scrolling) return true;
  return type === "hover" && signals.hovering;
}

export function followsEnd(
  following: boolean,
  scroll: { readonly delta: number; readonly after: number },
): boolean {
  const atEnd = scroll.after < EDGE_TOLERANCE;
  if (following) {
    return atEnd || scroll.delta >= 0;
  }
  return atEnd && scroll.delta > 0;
}

const STARTWARD_KEYS = new Set(["ArrowUp", "PageUp", "Home"]);

export function scrollsTowardStart(key: string, shiftKey: boolean, editing: boolean): boolean {
  if (editing) return false;
  return STARTWARD_KEYS.has(key) || (key === " " && shiftKey);
}

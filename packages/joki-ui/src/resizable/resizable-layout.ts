// Pure layout, unit, constraint, cascade, and keyboard-delta solver for JokiResizable.
//
// Adapted from ui-sdk's resizable layout engine (https://github.com/vercel-labs/ui,
// packages/core/src/components/resizable/resizable-layout.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

import { clamp } from "../shared/gauge.js";

export type ResizableSize = number | `${number}%` | `${number}px` | `${number}rem`;

export interface PanelConstraints {
  readonly min: number;
  readonly max: number;
  readonly collapsible: boolean;
  readonly collapsed: number;
  readonly initial: number | undefined;
}

export interface PanelSizes {
  readonly defaultSize?: ResizableSize | undefined;
  readonly minSize?: ResizableSize | undefined;
  readonly maxSize?: ResizableSize | undefined;
  readonly collapsible?: boolean | undefined;
  readonly collapsedSize?: ResizableSize | undefined;
}

export interface HandleBounds {
  readonly min: number;
  readonly max: number;
}

export interface KeyDeltaOptions {
  readonly vertical: boolean;
  readonly rtl: boolean;
  readonly step: number;
  readonly largeStep: number;
  readonly shiftKey: boolean;
}

const EPSILON = 1e-6;
const ABSOLUTE_UNIT = /(px|rem)\s*$/;

export function sameSize(a: number, b: number): boolean {
  return Math.abs(a - b) < EPSILON;
}

export function sameLayout(a: readonly number[], b: readonly number[]): boolean {
  return (
    a.length === b.length &&
    a.every((size, index) => {
      const other = b[index];
      return other !== undefined && sameSize(size, other);
    })
  );
}

function sum(sizes: readonly number[]): number {
  let total = 0;
  for (const size of sizes) total += size;
  return total;
}

export function isAbsolute(size: ResizableSize | undefined): boolean {
  return typeof size === "string" && ABSOLUTE_UNIT.test(size);
}

export function toPercent(size: ResizableSize | undefined, space: number, remSize = 16): number | undefined {
  if (size === undefined) return undefined;
  const value = typeof size === "number" ? size : Number.parseFloat(size);
  if (!Number.isFinite(value)) return undefined;
  if (!isAbsolute(size)) return value;
  if (!Number.isFinite(space) || space <= 0) return undefined;
  const pixels = typeof size === "string" && size.trim().endsWith("rem") ? value * remSize : value;
  return (pixels / space) * 100;
}

export function toCSS(size: ResizableSize): string {
  return isAbsolute(size) ? String(size).trim() : `${Number.parseFloat(String(size))}%`;
}

export function constraintsOf(sizes: PanelSizes, space: number, remSize?: number): PanelConstraints {
  const min = clamp(toPercent(sizes.minSize, space, remSize) ?? 0, 0, 100);
  const max = clamp(toPercent(sizes.maxSize, space, remSize) ?? 100, min, 100);
  const initial = toPercent(sizes.defaultSize, space, remSize);
  return {
    min,
    max,
    collapsible: Boolean(sizes.collapsible),
    collapsed: clamp(toPercent(sizes.collapsedSize, space, remSize) ?? 0, 0, min),
    initial: initial === undefined ? undefined : clamp(initial, 0, 100),
  };
}

function lowest(panel: PanelConstraints): number {
  return panel.collapsible ? panel.collapsed : panel.min;
}

export function isCollapsed(panel: PanelConstraints, size: number): boolean {
  return panel.collapsible && size <= panel.collapsed + EPSILON && panel.collapsed + EPSILON < panel.min;
}

function allowed(panel: PanelConstraints, size: number): boolean {
  if (size >= panel.min - EPSILON && size <= panel.max + EPSILON) return true;
  return panel.collapsible && sameSize(size, panel.collapsed);
}

export function settle(panel: PanelConstraints, target: number, current: number, threshold = 0.5): number {
  if (target >= panel.min - EPSILON) return clamp(target, panel.min, panel.max);
  if (!panel.collapsible) return panel.min;
  const span = panel.min - panel.collapsed;
  if (current <= panel.collapsed + EPSILON) {
    return target > panel.collapsed + span * (1 - threshold) + EPSILON ? panel.min : panel.collapsed;
  }
  return target < panel.collapsed + span * threshold - EPSILON ? panel.collapsed : panel.min;
}

function shrinkable(count: number, handle: number, forward: boolean, locked: readonly boolean[]): number[] {
  const indices: number[] = [];
  if (forward) {
    for (let index = handle + 1; index < count && (index === handle + 1 || !locked[index - 1]); index++) {
      indices.push(index);
    }
  } else {
    for (let index = handle; index >= 0 && (index === handle || !locked[index]); index--) {
      indices.push(index);
    }
  }
  return indices;
}

export function resizeAt(
  layout: readonly number[],
  panels: readonly PanelConstraints[],
  handle: number,
  delta: number,
  threshold = 0.5,
  locked: readonly boolean[] = [],
): readonly number[] {
  if (
    !Number.isFinite(delta) ||
    Math.abs(delta) < EPSILON ||
    handle < 0 ||
    handle >= layout.length - 1 ||
    layout.length !== panels.length ||
    locked[handle]
  ) {
    return layout;
  }
  const forward = delta > 0;
  const pivot = forward ? handle : handle + 1;
  const start = layout[pivot];
  const pivotPanel = panels[pivot];
  if (start === undefined || pivotPanel === undefined) return layout;

  const shrinking = shrinkable(layout.length, handle, forward, locked);
  const room = pivotPanel.max - start;
  let capacity = 0;
  for (const index of shrinking) {
    const size = layout[index];
    const panel = panels[index];
    if (size !== undefined && panel !== undefined) {
      capacity += Math.max(0, size - lowest(panel));
    }
  }
  const asked = Math.min(Math.abs(delta), room, capacity);
  const wanted = settle(pivotPanel, start + asked, start, threshold) - start;
  if (wanted <= EPSILON) return layout;

  const next = layout.slice();
  let given = 0;
  for (const index of shrinking) {
    const remaining = wanted - given;
    if (remaining <= EPSILON) break;
    const size = layout[index];
    const panel = panels[index];
    if (size === undefined || panel === undefined) continue;
    let settled = Math.min(size, settle(panel, size - remaining, size, threshold));
    if (given + size - settled > room + EPSILON) {
      settled = Math.min(size, Math.max(panel.min, size - remaining));
    }
    next[index] = settled;
    given += size - settled;
  }
  if (given <= EPSILON || !allowed(pivotPanel, start + given)) return layout;
  next[pivot] = start + given;
  return next;
}

export function homeDelta(layout: readonly number[], panels: readonly PanelConstraints[], handle: number): number {
  const panel = panels[handle];
  const size = layout[handle];
  if (panel === undefined || size === undefined) return 0;
  return lowest(panel) - size;
}

export function endDelta(layout: readonly number[], panels: readonly PanelConstraints[], handle: number): number {
  const panel = panels[handle];
  const size = layout[handle];
  if (panel === undefined || size === undefined) return 0;
  return panel.max - size;
}

export function handleBounds(
  layout: readonly number[],
  panels: readonly PanelConstraints[],
  handle: number,
  locked: readonly boolean[] = [],
): HandleBounds {
  const minLayout = resizeAt(layout, panels, handle, homeDelta(layout, panels, handle), 1, locked);
  const maxLayout = resizeAt(layout, panels, handle, endDelta(layout, panels, handle), 1, locked);
  return {
    min: minLayout[handle] ?? 0,
    max: maxLayout[handle] ?? 0,
  };
}

export function allHandleBounds(
  layout: readonly number[],
  panels: readonly PanelConstraints[],
  locked: readonly boolean[] = [],
): HandleBounds[] {
  const handleCount = Math.max(0, layout.length - 1);
  if (handleCount === 0) return [];
  const canFastPath =
    layout.length === panels.length &&
    panels.every((panel, index) => {
      const size = layout[index];
      return size !== undefined && !panel.collapsible && allowed(panel, size);
    });
  if (!canFastPath) {
    return Array.from({ length: handleCount }, (_, handle) => handleBounds(layout, panels, handle, locked));
  }
  const spare: number[] = [];
  for (let index = layout.length - 1; index >= 0; index--) {
    const size = layout[index] ?? 0;
    const panel = panels[index];
    const own = panel === undefined ? 0 : Math.max(0, size - panel.min);
    spare[index] = own + (locked[index] ? 0 : (spare[index + 1] ?? 0));
  }
  return Array.from({ length: handleCount }, (_, handle) => {
    const size = layout[handle] ?? 0;
    const before = panels[handle];
    const after = panels[handle + 1];
    const afterSize = layout[handle + 1] ?? 0;
    if (before === undefined || after === undefined || locked[handle]) return { min: size, max: size };
    const shrink = Math.min(size - before.min, after.max - afterSize);
    const grow = Math.min(before.max - size, spare[handle + 1] ?? 0);
    return {
      min: size - Math.max(0, shrink),
      max: size + Math.max(0, grow),
    };
  });
}

function distribute(next: number[], panels: readonly PanelConstraints[], left: number): number {
  let remaining = left;
  for (let index = 0; index < next.length && Math.abs(remaining) > EPSILON; index++) {
    const panel = panels[index];
    const current = next[index];
    if (panel === undefined || current === undefined || isCollapsed(panel, current)) continue;
    const change = remaining > 0 ? Math.min(remaining, panel.max - current) : Math.max(remaining, panel.min - current);
    next[index] = current + change;
    remaining -= change;
  }
  return remaining;
}

export function fitLayout(layout: readonly number[], panels: readonly PanelConstraints[]): number[] {
  const total = sum(layout);
  const scale = total > EPSILON && !sameSize(total, 100) ? 100 / total : 1;
  const next = panels.map((panel, index) => {
    const scaled = (layout[index] ?? 0) * scale;
    return settle(panel, scaled, scaled);
  });
  let left = distribute(next, panels, 100 - sum(next));
  for (let index = 0; index < next.length && left > EPSILON; index++) {
    const panel = panels[index];
    const current = next[index];
    if (panel === undefined || current === undefined || !isCollapsed(panel, current)) continue;
    const openCost = panel.min - current;
    let shrinkRoom = 0;
    for (let other = 0; other < next.length; other++) {
      const otherPanel = panels[other];
      const otherSize = next[other];
      if (otherPanel !== undefined && otherSize !== undefined && !isCollapsed(otherPanel, otherSize)) {
        shrinkRoom += Math.max(0, otherSize - otherPanel.min);
      }
    }
    if (openCost - left > shrinkRoom + EPSILON) continue;
    next[index] = panel.min;
    left = distribute(next, panels, left - openCost);
  }
  const lastIndex = next.length - 1;
  if (Math.abs(left) > EPSILON && lastIndex >= 0) {
    next[lastIndex] = (next[lastIndex] ?? 0) + left;
  }
  return next;
}

export function initialLayout(panels: readonly PanelConstraints[]): number[] {
  const given = panels.filter((panel) => panel.initial !== undefined);
  const left = Math.max(
    0,
    100 - sum(given.map((panel) => panel.initial ?? 0)),
  );
  const share = panels.length > given.length ? left / (panels.length - given.length) : 0;
  return fitLayout(
    panels.map((panel) => panel.initial ?? share),
    panels,
  );
}

export function carryLayout(
  previous: { readonly ids: readonly string[]; readonly layout: readonly number[] },
  ids: readonly string[],
  panels: readonly PanelConstraints[],
): number[] {
  const kept = new Map<string, number>();
  for (let index = 0; index < previous.ids.length; index++) {
    const id = previous.ids[index];
    const size = previous.layout[index];
    if (id !== undefined && size !== undefined) kept.set(id, size);
  }
  if (!ids.some((id) => kept.has(id))) return initialLayout(panels);
  const fresh = ids.map((id, index) => {
    if (kept.has(id)) return undefined;
    return panels[index]?.initial ?? 100 / ids.length;
  });
  const keptTotal = sum(ids.map((id) => kept.get(id) ?? 0));
  const room = Math.max(0, 100 - sum(fresh.map((size) => size ?? 0)));
  return fitLayout(
    ids.map((id, index) => fresh[index] ?? ((kept.get(id) ?? 0) / (keptTotal || 1)) * room),
    panels,
  );
}

export function resizePanel(
  layout: readonly number[],
  panels: readonly PanelConstraints[],
  index: number,
  target: number,
  threshold = 0.5,
  locked: readonly boolean[] = [],
): readonly number[] {
  const current = layout[index];
  if (current === undefined) return layout;
  const delta = target - current;
  const candidates: (readonly number[])[] = [];
  if (index < layout.length - 1 && !locked[index]) {
    candidates.push(resizeAt(layout, panels, index, delta, threshold, locked));
  }
  if (index > 0 && !locked[index - 1]) {
    candidates.push(resizeAt(layout, panels, index - 1, -delta, threshold, locked));
  }
  let best = layout;
  for (const candidate of candidates) {
    const candidateSize = candidate[index];
    const bestSize = best[index];
    if (
      candidateSize !== undefined &&
      bestSize !== undefined &&
      Math.abs(candidateSize - target) < Math.abs(bestSize - target) - EPSILON
    ) {
      best = candidate;
    }
  }
  return best;
}

export function toggleTarget(panels: readonly PanelConstraints[], handle: number): number | null {
  if (panels[handle]?.collapsible) return handle;
  if (panels[handle + 1]?.collapsible) return handle + 1;
  return null;
}

export function keyDelta(key: string, options: KeyDeltaOptions): number | null {
  const size = options.shiftKey ? options.largeStep : options.step;
  const [back, forward] = options.vertical
    ? (["ArrowUp", "ArrowDown"] as const)
    : options.rtl
      ? (["ArrowRight", "ArrowLeft"] as const)
      : (["ArrowLeft", "ArrowRight"] as const);
  if (key === forward) return size;
  if (key === back) return -size;
  return null;
}

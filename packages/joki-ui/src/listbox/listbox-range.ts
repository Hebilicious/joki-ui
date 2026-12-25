/* Selection range and toggle math for multi-select listboxes.

   Follows ui-sdk's listbox range helpers (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/selection/listbox-range.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

export interface RangeAnchor {
  readonly key: string;
  readonly base: readonly string[];
}

export function keysBetween(order: readonly string[], from: string, to: string): string[] {
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  if (start === -1 || end === -1) return [];
  return order.slice(Math.min(start, end), Math.max(start, end) + 1);
}

export function rangeSelection(
  order: readonly string[],
  anchor: RangeAnchor,
  to: string,
  options: { readonly additive: boolean; readonly selectable: (key: string) => boolean },
): string[] {
  const range = keysBetween(order, anchor.key, to).filter(options.selectable);
  const base = options.additive ? anchor.base : [];
  const kept = new Set(base);
  return [...base, ...range.filter((key) => !kept.has(key))];
}

export function toggledKeys(selected: readonly string[], key: string): string[] {
  return selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key];
}

export function allToggled(selected: readonly string[], selectable: readonly string[]): string[] {
  const current = new Set(selected);
  if (selectable.length > 0 && selectable.every((key) => current.has(key))) {
    const removed = new Set(selectable);
    return selected.filter((key) => !removed.has(key));
  }
  return [...selected, ...selectable.filter((key) => !current.has(key))];
}

export function isSameKeys(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

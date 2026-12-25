/* Sub-pixel layout geometry unaffected by ancestor CSS transforms, shared by
   JokiSegmentedControl and JokiCarousel.

   Adapted from ui-sdk's platform layout helpers (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/platform/layout.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

function isTransformed(style: CSSStyleDeclaration): boolean {
  return (
    style.transform !== "none" ||
    style.translate !== "none" ||
    style.scale !== "none" ||
    style.rotate !== "none"
  );
}

function movesRects(node: HTMLElement, parent: HTMLElement): boolean {
  const view = node.ownerDocument.defaultView;
  if (view === null) return true;
  for (let el: Element | null = node; el !== null && el !== parent; el = el.parentElement) {
    const scrolled = el !== node && (el.scrollLeft !== 0 || el.scrollTop !== 0);
    if (scrolled || isTransformed(view.getComputedStyle(el))) return true;
  }
  return false;
}

export function layoutSize(el: HTMLElement): { readonly width: number; readonly height: number } {
  const view = el.ownerDocument.defaultView;
  if (view === null) return { width: el.offsetWidth, height: el.offsetHeight };
  const style = view.getComputedStyle(el);
  const sum = (...names: string[]) =>
    names.reduce((total, name) => total + (Number.parseFloat(style.getPropertyValue(name)) || 0), 0);
  const contentBox = style.boxSizing !== "border-box";
  const width =
    Number.parseFloat(style.width) +
    (contentBox ? sum("padding-left", "padding-right", "border-left-width", "border-right-width") : 0);
  const height =
    Number.parseFloat(style.height) +
    (contentBox ? sum("padding-top", "padding-bottom", "border-top-width", "border-bottom-width") : 0);
  return {
    width: Number.isFinite(width) ? width : el.offsetWidth,
    height: Number.isFinite(height) ? height : el.offsetHeight,
  };
}

function offsetIn(node: HTMLElement, parent: HTMLElement): { readonly x: number; readonly y: number } {
  const offset = {
    x: node.offsetLeft + parent.clientLeft,
    y: node.offsetTop + parent.clientTop,
  };
  if (parent === node.ownerDocument.body || movesRects(node, parent)) return offset;

  const rect = node.getBoundingClientRect();
  const parentRect = parent.getBoundingClientRect();
  const size = layoutSize(parent);
  const x =
    parentRect.width === 0
      ? offset.x
      : ((rect.left - parentRect.left) * size.width) / parentRect.width + parent.scrollLeft;
  const y =
    parentRect.height === 0
      ? offset.y
      : ((rect.top - parentRect.top) * size.height) / parentRect.height + parent.scrollTop;
  return {
    x: Math.abs(x - offset.x) < 1 ? x : offset.x,
    y: Math.abs(y - offset.y) < 1 ? y : offset.y,
  };
}

export function layoutOrigin(el: HTMLElement): { readonly x: number; readonly y: number } {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node !== null) {
    const parent: HTMLElement | null =
      node.offsetParent instanceof HTMLElement ? node.offsetParent : null;
    if (parent === null) {
      x += node.offsetLeft;
      y += node.offsetTop;
      break;
    }
    const offset = offsetIn(node, parent);
    x += offset.x;
    y += offset.y;
    node = parent;
  }
  return { x, y };
}

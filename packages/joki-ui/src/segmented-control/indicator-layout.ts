/* Layout geometry and indicator binding for JokiSegmentedControlIndicator.
   Measures fractional sub-pixel layout boxes unaffected by ancestor transforms and tracks
   active item changes, pointer hover, resizes, DOM mutations and reading direction flips.

   Adapted from ui-sdk's layout and selection indicator foundation
   (https://github.com/vercel-labs/ui, packages/core/src/foundation/platform/layout.ts and
   packages/core/src/foundation/selection/indicator.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

export type SegmentedControlOrientation = "horizontal" | "vertical";
export type SegmentedControlDirection = "none" | "left" | "right" | "up" | "down";

export interface IndicatorBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

function isTransformed(style: CSSStyleDeclaration): boolean {
  return (
    style.transform !== "none" ||
    style.translate !== "none" ||
    style.scale !== "none" ||
    style.rotate !== "none"
  );
}

function movesRects(node: HTMLElement, parent: HTMLElement): boolean {
  for (let el: Element | null = node; el !== null && el !== parent; el = el.parentElement) {
    const scrolled = el !== node && (el.scrollLeft !== 0 || el.scrollTop !== 0);
    if (scrolled || isTransformed(getComputedStyle(el))) return true;
  }
  return false;
}

function layoutSize(el: HTMLElement): { readonly width: number; readonly height: number } {
  const style = getComputedStyle(el);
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

function offsetParentOf(node: HTMLElement): HTMLElement | null {
  const parent = node.offsetParent;
  return parent instanceof HTMLElement ? parent : null;
}

function layoutOrigin(el: HTMLElement): { readonly x: number; readonly y: number } {
  let x = 0;
  let y = 0;
  for (let node: HTMLElement | null = el; node !== null; node = offsetParentOf(node)) {
    const parent = offsetParentOf(node);
    if (parent === null) {
      x += node.offsetLeft;
      y += node.offsetTop;
      continue;
    }
    const offset = offsetIn(node, parent);
    x += offset.x;
    y += offset.y;
  }
  return { x, y };
}

function scrollArea(container: HTMLElement): { readonly width: number; readonly height: number } {
  const style = getComputedStyle(container);
  const size = layoutSize(container);
  const edge = (start: string, end: string) =>
    (Number.parseFloat(style.getPropertyValue(start)) || 0) +
    (Number.parseFloat(style.getPropertyValue(end)) || 0);
  const padding = (outer: number, border: number, offset: number, client: number) => {
    const inner = outer - border;
    return Math.abs(inner - client) < 1 ? inner : inner - Math.max(0, offset - client - Math.round(border));
  };
  return {
    width:
      container.scrollWidth > container.clientWidth
        ? container.scrollWidth
        : padding(
            size.width,
            edge("border-left-width", "border-right-width"),
            container.offsetWidth,
            container.clientWidth,
          ),
    height:
      container.scrollHeight > container.clientHeight
        ? container.scrollHeight
        : padding(
            size.height,
            edge("border-top-width", "border-bottom-width"),
            container.offsetHeight,
            container.clientHeight,
          ),
  };
}

export function layoutBox(el: HTMLElement, container: HTMLElement): IndicatorBox {
  const at = layoutOrigin(el);
  const origin = layoutOrigin(container);
  const left = at.x - origin.x - container.clientLeft;
  const top = at.y - origin.y - container.clientTop;
  const { width, height } = layoutSize(el);
  const area = scrollArea(container);
  return {
    left,
    top,
    width,
    height,
    right: area.width - (left + width),
    bottom: area.height - (top + height),
  };
}

export function directionBetween(
  from: { readonly left: number; readonly top: number } | undefined,
  to: { readonly left: number; readonly top: number } | undefined,
  orientation: SegmentedControlOrientation,
): SegmentedControlDirection {
  if (from === undefined || to === undefined) return "none";
  const a = orientation === "vertical" ? from.top : from.left;
  const b = orientation === "vertical" ? to.top : to.left;
  if (b === a) return "none";
  if (orientation === "vertical") return b > a ? "down" : "up";
  return b > a ? "right" : "left";
}

export interface BindIndicatorOptions {
  readonly list: () => HTMLElement | null;
  readonly active: () => HTMLElement | undefined;
  readonly itemSelector: string;
  readonly followHover: () => boolean;
  readonly write: (box: IndicatorBox | undefined) => void;
}

export interface BoundIndicator {
  readonly remeasure: () => void;
  readonly update: () => void;
  readonly dispose: () => void;
}

export function bindIndicator(options: BindIndicatorOptions): BoundIndicator {
  let hovered: HTMLElement | undefined;
  let listened: HTMLElement | undefined;
  let disposed = false;

  const currentHover = () =>
    options.followHover() && hovered !== undefined && listened?.contains(hovered) ? hovered : undefined;

  const update = () => {
    if (disposed) return;
    const list = options.list();
    if (list !== null && typeof list.checkVisibility === "function" && !list.checkVisibility()) return;
    const target = currentHover() ?? options.active();
    options.write(target !== undefined && list !== null ? layoutBox(target, list) : undefined);
  };

  const setHovered = (next: HTMLElement | undefined) => {
    if (next === hovered) return;
    hovered = next;
    update();
  };

  const onPointerOver = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !options.followHover()) return;
    if (!(event.target instanceof Element)) return;
    const item = event.target.closest<HTMLElement>(options.itemSelector);
    if (item === null || !options.list()?.contains(item)) return;
    if (!item.matches('[disabled], [aria-disabled="true"]')) setHovered(item);
  };

  const onPointerLeave = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    setHovered(undefined);
  };

  const stopHover = () => {
    listened?.removeEventListener("pointerover", onPointerOver);
    listened?.removeEventListener("pointerleave", onPointerLeave);
    listened = undefined;
  };

  const syncHoverListener = () => {
    const list = options.list() ?? undefined;
    if (list === listened) return;
    stopHover();
    hovered = undefined;
    list?.addEventListener("pointerover", onPointerOver);
    list?.addEventListener("pointerleave", onPointerLeave);
    listened = list;
  };

  const resizeObserver = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
  const observed = new Set<Element>();

  const observeTargets = () => {
    if (disposed) return;
    const list = options.list();
    const targets = new Set<Element>(list !== null ? [list, ...list.querySelectorAll(options.itemSelector)] : []);
    for (const prev of observed) {
      if (!targets.has(prev)) {
        observed.delete(prev);
        resizeObserver?.unobserve(prev);
      }
    }
    for (const target of targets) {
      if (!observed.has(target)) {
        observed.add(target);
        resizeObserver?.observe(target);
      }
    }
    syncHoverListener();
  };

  const remeasure = () => {
    if (disposed) return;
    observeTargets();
    update();
  };

  const dirObserver = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(update);
  const listObserver =
    typeof MutationObserver === "undefined"
      ? undefined
      : new MutationObserver(() => {
          remeasure();
        });

  const attachObservers = () => {
    if (disposed) return;
    const list = options.list();
    if (list !== null) {
      dirObserver?.observe(list.ownerDocument.documentElement, {
        attributeFilter: ["dir"],
        subtree: true,
      });
      listObserver?.observe(list, { childList: true, subtree: true });
    }
    observeTargets();
    if (resizeObserver === undefined) update();
  };

  queueMicrotask(attachObservers);

  return {
    remeasure,
    update,
    dispose() {
      disposed = true;
      stopHover();
      resizeObserver?.disconnect();
      dirObserver?.disconnect();
      listObserver?.disconnect();
      observed.clear();
    },
  };
}

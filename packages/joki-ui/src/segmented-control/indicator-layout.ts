/* Layout geometry and indicator binding for JokiSegmentedControlIndicator.
   Measures fractional sub-pixel layout boxes unaffected by ancestor transforms and tracks
   active item changes, pointer hover, resizes, DOM mutations and reading direction flips.

   Adapted from ui-sdk's layout and selection indicator foundation
   (https://github.com/vercel-labs/ui, packages/core/src/foundation/platform/layout.ts and
   packages/core/src/foundation/selection/indicator.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { layoutOrigin, layoutSize } from "../shared/layout.js";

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

const ITEM_SELECTOR = '[role="radio"]';

function layoutBox(el: HTMLElement, container: HTMLElement): IndicatorBox {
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
  readonly followHover: () => boolean;
  readonly write: (box: IndicatorBox | undefined) => void;
}

export interface BoundIndicator {
  readonly remeasure: () => void;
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
    const item = event.target.closest<HTMLElement>(ITEM_SELECTOR);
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
    const targets = new Set<Element>(list !== null ? [list, ...list.querySelectorAll(ITEM_SELECTOR)] : []);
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

/* Timeline: a list or feed of dated events with one roving tab stop, arrow/Home/End navigation,
   PageUp/PageDown feed movement, DOM-order tracking, and SSR-safe initial tab stop claiming.

   The behavior, roving tab stop rules, SSR claim, feed semantics, and DOM-order tracking follow
   the design of ui-sdk's timeline and roving-focus primitives (https://github.com/vercel-labs/ui,
   packages/core/src/components/timeline/timeline.ts and packages/core/src/foundation/focus/
   roving-focus.ts, commit c4d98a8). ui-sdk is Copyright 2026 Vercel, Inc., licensed under the
   Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, onMounted, onScopeDispose, shallowRef, type ShallowRef } from "vue";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isRightToLeft, rovingStep, rovingTarget, tabStopIndex } from "../shared/roving-focus.js";
import type {
  RegisteredTimelineItem,
  TimelineFamily,
  TimelineOrientation,
} from "./timeline-context.js";

export interface JokiTimelineOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly orientation: () => TimelineOrientation;
  readonly loop: () => boolean;
  readonly feed: () => boolean;
  readonly busy: () => boolean;
}

function compareByDocumentOrder(a: RegisteredTimelineItem, b: RegisteredTimelineItem): number {
  const elA = a.element.value;
  const elB = b.element.value;
  if (elA === elB) return 0;
  if (elA === null) return 1;
  if (elB === null) return -1;
  const pos = elA.compareDocumentPosition(elB);
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  return 0;
}

export function useJokiTimeline(options: JokiTimelineOptions) {
  const mounted = shallowRef(false);
  const items = shallowRef<readonly RegisteredTimelineItem[]>([]);
  const remembered = shallowRef<string | null>(null);
  const domOrderVersion = shallowRef(0);
  let claimed: string | undefined;

  const orientation = (): TimelineOrientation =>
    options.orientation() === "horizontal" ? "horizontal" : "vertical";

  const orderedItems = computed<readonly RegisteredTimelineItem[]>(() => {
    void domOrderVersion.value;
    const all = items.value;
    if (!mounted.value || all.length <= 1) return all;
    return [...all].sort(compareByDocumentOrder);
  });

  const indices = computed<ReadonlyMap<string, number>>(() => {
    const map = new Map<string, number>();
    if (!mounted.value) return map;
    const ordered = orderedItems.value;
    for (let index = 0; index < ordered.length; index++) {
      map.set(ordered[index]!.key, index);
    }
    return map;
  });

  const tabStop = computed<string | null>(() => {
    if (!mounted.value) return null;
    const ordered = orderedItems.value;
    if (ordered.length === 0) return null;
    const rememberedIndex =
      remembered.value === null ? -1 : ordered.findIndex((entry) => entry.key === remembered.value);
    const candidates = ordered.map((entry) => ({
      disabled: false,
      preferred: entry.status() === "current",
    }));
    return ordered[tabStopIndex(candidates, rememberedIndex)]?.key ?? null;
  });

  onMounted(() => {
    mounted.value = true;
    const rootEl = options.root.value;
    if (typeof document !== "undefined" && document.activeElement !== null) {
      const active = items.value.find((entry) => entry.element.value === document.activeElement);
      if (active !== undefined) remembered.value = active.key;
    }
    if (rootEl === null || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver((records) => {
      const elements = new Set<Element>();
      for (const entry of items.value) {
        const el = entry.element.value;
        if (el !== null) elements.add(el);
      }
      if (elements.size === 0) return;
      const matches = (nodes: NodeList) => {
        for (const node of nodes) {
          if (!(node instanceof Element)) continue;
          if (elements.has(node)) return true;
          for (const el of elements) {
            if (node.contains(el)) return true;
          }
        }
        return false;
      };
      if (records.some((record) => matches(record.addedNodes) || matches(record.removedNodes))) {
        domOrderVersion.value += 1;
      }
    });
    observer.observe(rootEl, { childList: true, subtree: true });
    onScopeDispose(() => observer.disconnect());
  });

  function isTabStop(key: string): boolean {
    if (!mounted.value) {
      if (claimed === undefined) claimed = key;
      return claimed === key;
    }
    return tabStop.value === key;
  }

  function register(entry: RegisteredTimelineItem): void {
    items.value = [...items.value, entry];
    onScopeDispose(() => {
      items.value = items.value.filter((other) => other !== entry);
      if (remembered.value === entry.key) remembered.value = null;
    });
  }

  function focus(value?: string): void {
    const ordered = orderedItems.value;
    if (value !== undefined) {
      const match = ordered.find((entry) => entry.value() === value);
      if (match === undefined) return;
      remembered.value = match.key;
      match.element.value?.focus();
      return;
    }
    const stop = tabStop.value;
    const target =
      (stop !== null ? ordered.find((entry) => entry.key === stop) : undefined) ?? ordered[0];
    target?.element.value?.focus();
  }

  function keydown(event: KeyboardEvent, el: HTMLElement | null): void {
    if (
      event.defaultPrevented ||
      isInputMethodKeydown(event) ||
      el === null ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }

    if (options.feed() && (event.key === "PageDown" || event.key === "PageUp")) {
      const ordered = orderedItems.value;
      const index = ordered.findIndex((entry) => entry.element.value === el);
      const next = index !== -1 ? ordered[index + (event.key === "PageDown" ? 1 : -1)] : undefined;
      if (next?.element.value) {
        event.preventDefault();
        next.element.value.focus();
      }
      return;
    }

    if (event.target !== el) return;

    const step = rovingStep(event.key, orientation(), isRightToLeft(el));
    if (step === undefined) return;

    event.preventDefault();
    const elements: HTMLElement[] = [];
    for (const entry of orderedItems.value) {
      if (entry.element.value !== null) elements.push(entry.element.value);
    }
    rovingTarget(elements, el, step, options.loop())?.focus();
  }

  const family: TimelineFamily = {
    orientation,
    feed: options.feed,
    register,
    isTabStop,
    indexOf: (key) => indices.value.get(key),
    count: () => indices.value.size,
    remember: (key) => {
      remembered.value = key;
    },
    keydown,
  };

  return {
    orientation,
    family,
    focus,
    get root() {
      const isFeed = options.feed();
      const isBusy = isFeed && options.busy();
      return {
        role: isFeed ? ("feed" as const) : ("list" as const),
        "aria-busy": isBusy ? ("true" as const) : undefined,
        "data-orientation": orientation(),
        "data-busy": isBusy ? ("" as const) : undefined,
        style: mounted.value
          ? { "--joki-timeline-count": String(indices.value.size) }
          : undefined,
      };
    },
  };
}

export type JokiTimeline = ReturnType<typeof useJokiTimeline>;

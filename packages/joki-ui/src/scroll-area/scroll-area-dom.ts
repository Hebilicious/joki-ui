/* DOM helpers for JokiScrollArea: uninherited CSS custom property registration,
   scrollable-region tab-stop management, and nested scroller / editing checks.

   Adapted from ui-sdk's platform and focus foundation modules (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/platform/style.ts, packages/core/src/foundation/focus/tabbable.ts,
   packages/core/src/components/scroll-area/scroll-area-view.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

const registeredProperties = new Set<string>();

export function registerUninherited(names: readonly string[]): void {
  if (typeof CSS === "undefined" || typeof CSS.registerProperty !== "function") {
    return;
  }
  for (const name of names) {
    if (registeredProperties.has(name)) continue;
    registeredProperties.add(name);
    try {
      CSS.registerProperty({ name, syntax: "*", inherits: false });
    } catch {
      // A page-registered property keeps its own definition.
    }
  }
}

let queuedIdleWork: (() => void)[] | undefined;

export function runWhenIdle(work: () => void): void {
  if (typeof window === "undefined") return;
  if (performance.getEntriesByType("paint").length === 0) {
    work();
    return;
  }
  if (queuedIdleWork !== undefined) {
    queuedIdleWork.push(work);
    return;
  }
  queuedIdleWork = [work];
  const schedule = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 0));
  schedule(() => {
    const jobs = queuedIdleWork;
    queuedIdleWork = undefined;
    if (jobs === undefined) return;
    for (const job of jobs) job();
  });
}

const FOCUSABLE_SELECTOR =
  'a[href],button,input:not([type="hidden"]),select,textarea,iframe,summary,[contenteditable]:not([contenteditable="false"]),[tabindex]';

const ownTabStops = new WeakSet<Element>();

function takesFocus(node: Element, root: Element): boolean {
  if (!(node instanceof HTMLElement)) return false;
  const inert = node.closest("[inert]");
  return (
    node.tabIndex >= 0 &&
    !node.matches(":disabled") &&
    !(inert !== null && inert !== root && root.contains(inert))
  );
}

function holdsFocusable(el: Element, root: Element = el): boolean {
  for (const node of el.querySelectorAll(FOCUSABLE_SELECTOR)) {
    if (takesFocus(node, root)) return true;
  }
  return false;
}

function holdsFocusableNode(node: Node, root: Element): boolean {
  if (!(node instanceof Element)) return false;
  return (node.matches(FOCUSABLE_SELECTOR) && takesFocus(node, root)) || holdsFocusable(node, root);
}

export interface TabStopHandle {
  readonly check: () => void;
  readonly stop: () => void;
}

export function bindTabStop(el: HTMLElement, wanted: () => boolean): TabStopHandle {
  const authored = el.hasAttribute("tabindex") && !ownTabStops.has(el);
  let holds = holdsFocusable(el);

  const check = () => {
    if (authored) return;
    const stop = wanted() && !holds ? "0" : null;
    if (el.getAttribute("tabindex") === stop) return;
    if (stop === null) {
      el.removeAttribute("tabindex");
      ownTabStops.delete(el);
    } else {
      el.setAttribute("tabindex", stop);
      ownTabStops.add(el);
    }
  };

  check();

  if (typeof MutationObserver === "undefined") {
    return { check, stop: () => {} };
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.target === el && record.type === "attributes") continue;
      if (record.type === "attributes" || (holds && record.removedNodes.length > 0)) {
        holds = holdsFocusable(el);
        break;
      }
      if (!holds) {
        for (const node of record.addedNodes) {
          if (holdsFocusableNode(node, el)) {
            holds = true;
            break;
          }
        }
      }
    }
    check();
  });

  observer.observe(el, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["tabindex", "disabled", "href", "contenteditable", "inert"],
  });

  return {
    check,
    stop: () => observer.disconnect(),
  };
}

export function isEditingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

export function scrollsInsideViewport(target: EventTarget | null, viewport: HTMLElement): boolean {
  const view = viewport.ownerDocument.defaultView;
  if (view === null) return false;
  for (
    let el = target instanceof Element ? target : null;
    el !== null && el !== viewport;
    el = el.parentElement
  ) {
    if (el.scrollTop <= 0 || el.scrollHeight <= el.clientHeight) continue;
    const { overflowY } = view.getComputedStyle(el);
    if (overflowY === "auto" || overflowY === "scroll") return true;
  }
  return false;
}

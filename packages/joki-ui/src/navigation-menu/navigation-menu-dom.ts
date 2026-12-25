/* DOM helpers for JokiNavigationMenu: tabbable discovery, document ordering, viewport sizing,
   indicator geometry, and layout collapse for hidden="until-found" content kept in place.

   Adapted from ui-sdk's navigation menu DOM and focus helpers (https://github.com/vercel-labs/ui,
   packages/core/src/components/navigation-menu/navigation-menu-{dom,focus}.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

const TABBABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "[tabindex]",
  "[contenteditable='']",
  "[contenteditable='true']",
].join(",");

const EDITABLE_FIELD_SELECTOR =
  'input:not([type="checkbox"], [type="button"], [type="submit"], [type="reset"], [type="image"]), textarea, select';

export function isEditableField(event: Event): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return false;
  const origin = target.shadowRoot ? event.composedPath()[0] : target;
  const field = origin instanceof HTMLElement ? origin : target;
  return field.isContentEditable || field.matches(EDITABLE_FIELD_SELECTOR);
}

export function documentOrder(a: Element, b: Element): number {
  if (a === b) return 0;
  const relation = a.compareDocumentPosition(b);
  if (relation & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (relation & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  return 0;
}

export function isAfter(earlier: Node, later: Node): boolean {
  return Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);
}

export function isElementVisible(element: HTMLElement): boolean {
  if (element.closest("[inert]")) return false;
  if (typeof element.checkVisibility === "function") {
    return element.checkVisibility({ visibilityProperty: true });
  }
  return !element.closest("[hidden]") && getComputedStyle(element).visibility !== "hidden";
}

function isTabbable(element: HTMLElement): boolean {
  if (element.tabIndex < 0) return false;
  if (element.hasAttribute("disabled")) return false;
  return isElementVisible(element);
}

export function tabbables(container: ParentNode): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR)].filter(isTabbable);
}

export function nextTabbable(from: HTMLElement, skip?: HTMLElement | null): HTMLElement | undefined {
  const doc = from.ownerDocument;
  const all = tabbables(doc.body).filter((el) => el === from || !skip?.contains(el));
  const index = all.indexOf(from);
  if (index !== -1) return all[index + 1];
  return all.find((el) => isAfter(from, el));
}

function frameOf(element: HTMLElement): { readonly width: number; readonly height: number } {
  const style = getComputedStyle(element);
  if (style.boxSizing !== "border-box") return { width: 0, height: 0 };
  const sum = (...names: string[]) =>
    names.reduce((total, name) => total + (Number.parseFloat(style.getPropertyValue(name)) || 0), 0);
  return {
    width: sum("border-left-width", "border-right-width"),
    height: sum("border-top-width", "border-bottom-width"),
  };
}

function layoutSize(element: HTMLElement): { readonly width: number; readonly height: number } {
  return {
    width: element.offsetWidth,
    height: element.offsetHeight,
  };
}

export function createViewportSize(config: {
  readonly viewport: () => HTMLElement | null;
  readonly content: () => HTMLElement | null;
}) {
  const sizes = new WeakMap<Element, { readonly width: number; readonly height: number }>();

  function write(): void {
    const viewport = config.viewport();
    const content = config.content();
    const size = content ? sizes.get(content) : undefined;
    if (!viewport || !size) return;
    const frame = frameOf(viewport);
    viewport.style.setProperty("--joki-viewport-width", `${size.width + frame.width}px`);
    viewport.style.setProperty("--joki-viewport-height", `${size.height + frame.height}px`);
  }

  const resize =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver((entries) => {
          for (const entry of entries) {
            const box = entry.borderBoxSize?.[0];
            sizes.set(
              entry.target,
              box
                ? { width: box.inlineSize, height: box.blockSize }
                : { width: entry.contentRect.width, height: entry.contentRect.height },
            );
          }
          write();
        });

  return {
    write,
    observe(element: HTMLElement): () => void {
      resize?.observe(element);
      return () => {
        resize?.unobserve(element);
        sizes.delete(element);
      };
    },
    measure(element: HTMLElement): void {
      sizes.set(element, layoutSize(element));
      write();
    },
    disconnect(): void {
      resize?.disconnect();
    },
  };
}

function layoutBox(target: HTMLElement, container: HTMLElement) {
  let left = 0;
  let top = 0;
  let current: HTMLElement | null = target;
  while (current !== null && current !== container) {
    left += current.offsetLeft;
    top += current.offsetTop;
    const parent: Element | null = current.offsetParent;
    if (!(parent instanceof HTMLElement)) break;
    if (parent !== container) {
      left += parent.clientLeft;
      top += parent.clientTop;
    }
    current = parent;
  }
  const width = target.offsetWidth;
  const height = target.offsetHeight;
  return {
    left,
    top,
    width,
    height,
    right: container.clientWidth - left - width,
    bottom: container.clientHeight - top - height,
  };
}

export function bindIndicatorElement(
  element: HTMLElement,
  config: {
    readonly target: () => HTMLElement | undefined;
    readonly list: () => HTMLElement | null;
    readonly items: () => readonly HTMLElement[];
    readonly root: () => HTMLElement | null;
    readonly followHover: () => boolean;
  },
) {
  let hovered: HTMLElement | undefined;
  let listListening: HTMLElement | null = null;

  const update = () => {
    const target = (config.followHover() ? hovered : undefined) ?? config.target();
    const container =
      element.offsetParent instanceof HTMLElement ? element.offsetParent : element.parentElement;
    if (!target || !container) {
      element.removeAttribute("data-visible");
      return;
    }
    const box = layoutBox(target, container);
    element.style.setProperty("--joki-active-item-left", `${box.left}px`);
    element.style.setProperty("--joki-active-item-right", `${box.right}px`);
    element.style.setProperty("--joki-active-item-top", `${box.top}px`);
    element.style.setProperty("--joki-active-item-bottom", `${box.bottom}px`);
    element.style.setProperty("--joki-active-item-width", `${box.width}px`);
    element.style.setProperty("--joki-active-item-height", `${box.height}px`);
    element.setAttribute("data-visible", "");
  };

  const onPointerOver = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !config.followHover()) return;
    if (!(event.target instanceof Element)) return;
    const match = config.items().find((item) => item.contains(event.target as Node));
    if (match !== hovered) {
      hovered = match;
      update();
    }
  };

  const onPointerLeave = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    if (hovered !== undefined) {
      hovered = undefined;
      update();
    }
  };

  const sized = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
  const currentObserver = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(update);
  const root = config.root();
  if (root) {
    currentObserver?.observe(root, { subtree: true, attributeFilter: ["aria-current"] });
  }

  let observed = new Set<HTMLElement>();
  const syncObserved = () => {
    const list = config.list();
    if (list !== listListening) {
      if (listListening) {
        listListening.removeEventListener("pointerover", onPointerOver);
        listListening.removeEventListener("pointerleave", onPointerLeave);
      }
      listListening = list;
      if (listListening) {
        listListening.addEventListener("pointerover", onPointerOver);
        listListening.addEventListener("pointerleave", onPointerLeave);
      }
    }
    const next = new Set<HTMLElement>();
    if (list) next.add(list);
    for (const item of config.items()) next.add(item);
    for (const prev of observed) {
      if (!next.has(prev)) sized?.unobserve(prev);
    }
    for (const item of next) {
      if (!observed.has(item)) sized?.observe(item);
    }
    observed = next;
  };

  const listObserver =
    typeof MutationObserver === "undefined"
      ? undefined
      : new MutationObserver(() => {
          syncObserved();
          update();
        });

  let bound = true;
  queueMicrotask(() => {
    if (!bound) return;
    syncObserved();
    const list = config.list();
    if (list) listObserver?.observe(list, { childList: true, subtree: true });
    update();
  });

  return {
    update,
    dispose(): void {
      bound = false;
      if (listListening) {
        listListening.removeEventListener("pointerover", onPointerOver);
        listListening.removeEventListener("pointerleave", onPointerLeave);
      }
      sized?.disconnect();
      currentObserver?.disconnect();
      listObserver?.disconnect();
    },
  };
}

const COLLAPSED_STYLES: Readonly<Record<string, string>> = {
  position: "absolute",
  width: "0",
  height: "0",
  padding: "0",
  "border-width": "0",
  overflow: "hidden",
  "pointer-events": "none",
};

export function createHiddenCollapse(element: HTMLElement) {
  const saved = new Map<string, { readonly before: string; readonly after: string }>();

  function release(): void {
    for (const [name, { before, after }] of saved) {
      if (element.style.getPropertyValue(name) !== after) continue;
      if (before) element.style.setProperty(name, before);
      else element.style.removeProperty(name);
    }
    saved.clear();
  }

  function apply(collapsed: boolean): void {
    if (collapsed === (saved.size > 0)) return;
    if (!collapsed) {
      release();
      return;
    }
    for (const [name, value] of Object.entries(COLLAPSED_STYLES)) {
      const before = element.style.getPropertyValue(name);
      element.style.setProperty(name, value);
      saved.set(name, { before, after: element.style.getPropertyValue(name) });
    }
  }

  return { apply, release };
}

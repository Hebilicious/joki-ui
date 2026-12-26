// Document-level pointer hit testing, scrollbar and overlay guards, click swallowing,
// touch pan prevention, nested crossing handle detection, and CSP-safe global cursor styles.
//
// Adapted from ui-sdk's resizable handles, pointer, and scrollbar helpers
// (https://github.com/vercel-labs/ui, packages/core/src/components/resizable/resizable-handles.ts,
// packages/core/src/foundation/drag-and-drop/pointer.ts, and
// packages/core/src/foundation/platform/scrollbar.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

export interface HandleTarget {
  readonly el: HTMLElement;
  readonly root: () => HTMLElement | null;
  readonly axis: () => "x" | "y" | null;
  readonly cursor: () => string;
  readonly start: (event: PointerEvent) => void;
  readonly hover: (hovered: boolean) => void;
}

const HIT_SIZE = { fine: 10, coarse: 24 } as const;

const targets = new Set<HandleTarget>();
const listening = new WeakSet<Document>();
let hovered: HandleTarget[] = [];
let active: HandleTarget[] = [];
let activeTouch = false;
let releaseTouch = () => {};

function isSecondaryPointer(event: PointerEvent): boolean {
  return !event.isPrimary && event.pointerType !== "mouse" && event.pointerType !== "";
}

function onScrollbar(
  point: { readonly x: number; readonly y: number },
  box: {
    readonly width: number;
    readonly height: number;
    readonly clientLeft: number;
    readonly clientTop: number;
    readonly clientWidth: number;
    readonly clientHeight: number;
    readonly borders: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
  },
): boolean {
  const { x, y } = point;
  const { borders } = box;
  const inBorders =
    x >= borders.left &&
    x < box.width - borders.right &&
    y >= borders.top &&
    y < box.height - borders.bottom;
  const inPadding =
    x >= box.clientLeft &&
    x < box.clientLeft + box.clientWidth &&
    y >= box.clientTop &&
    y < box.clientTop + box.clientHeight;
  return inBorders && !inPadding;
}

function pressedScrollbar(event: PointerEvent, target: Node): boolean {
  if (!(target instanceof Element)) return false;
  const doc = target.ownerDocument;
  if (target === doc.documentElement) {
    return event.clientX >= target.clientWidth || event.clientY >= target.clientHeight;
  }
  if (target.clientWidth === 0 && target.clientHeight === 0) return false;
  const rect = target.getBoundingClientRect();
  const style = getComputedStyle(target);
  return onScrollbar(
    { x: event.clientX - rect.left, y: event.clientY - rect.top },
    {
      width: rect.width,
      height: rect.height,
      clientLeft: target.clientLeft,
      clientTop: target.clientTop,
      clientWidth: target.clientWidth,
      clientHeight: target.clientHeight,
      borders: {
        top: Number.parseFloat(style.borderTopWidth) || 0,
        right: Number.parseFloat(style.borderRightWidth) || 0,
        bottom: Number.parseFloat(style.borderBottomWidth) || 0,
        left: Number.parseFloat(style.borderLeftWidth) || 0,
      },
    },
  );
}

export function swallowNextClick(doc: Document, untilRelease = false, pointerId?: number): void {
  const view = doc.defaultView ?? window;
  const ours = (event: Event) =>
    pointerId === undefined ||
    !("pointerId" in event) ||
    (event as PointerEvent).pointerId === pointerId;
  const swallow = (event: Event) => {
    if (!ours(event)) return;
    event.preventDefault();
    event.stopPropagation();
    doc.removeEventListener("click", swallow, true);
  };
  const forget = () => {
    doc.removeEventListener("click", swallow, true);
    doc.removeEventListener("pointerdown", press, true);
    doc.removeEventListener("pointerup", release, true);
    doc.removeEventListener("pointercancel", release, true);
  };
  const press = (event: Event) => {
    if (ours(event)) forget();
  };
  const release = (event: Event) => {
    if (ours(event)) view.setTimeout(forget);
  };
  doc.addEventListener("click", swallow, true);
  doc.addEventListener("pointerdown", press, true);
  if (!untilRelease) {
    view.setTimeout(forget);
    return;
  }
  doc.addEventListener("pointerup", release, true);
  doc.addEventListener("pointercancel", release, true);
}

function owns(target: HandleTarget, top: Element): boolean {
  return target.el.contains(top) || (target.root()?.contains(top) ?? false);
}

function someOwns(top: Element): boolean {
  for (const target of targets) {
    if (owns(target, top)) return true;
  }
  return false;
}

function hitTest(x: number, y: number, coarse: boolean, top: Element | null): HandleTarget[] {
  if (top !== null && !someOwns(top)) return [];
  const pad = coarse ? HIT_SIZE.coarse : HIT_SIZE.fine;
  const hits: { readonly target: HandleTarget; readonly axis: "x" | "y"; readonly distance: number }[] = [];
  for (const target of targets) {
    const axis = target.axis();
    if (axis === null || !target.el.isConnected) continue;
    const rect = target.el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    const thickness = axis === "x" ? rect.width : rect.height;
    const reach = Math.max(0, (pad - thickness) / 2);
    const dx = Math.max(rect.left - x, 0, x - rect.right);
    const dy = Math.max(rect.top - y, 0, y - rect.bottom);
    if (dx <= reach && dy <= reach) {
      hits.push({ target, axis, distance: Math.hypot(dx, dy) });
    }
  }
  if (top !== null && !hits.some(({ target }) => owns(target, top))) return [];
  hits.sort((a, b) => a.distance - b.distance);
  const nearest = hits[0];
  if (nearest === undefined) return [];
  const crossing = hits.find((hit) => hit.axis !== nearest.axis);
  return crossing !== undefined ? [nearest.target, crossing.target] : [nearest.target];
}

function holdTouch(doc: Document): void {
  releaseTouch();
  const hold = (event: TouchEvent) => event.preventDefault();
  const end = (event: TouchEvent) => {
    if (event.touches.length === 0) releaseTouch();
  };
  releaseTouch = () => {
    doc.removeEventListener("touchmove", hold, true);
    doc.removeEventListener("touchend", end, true);
    doc.removeEventListener("touchcancel", end, true);
    releaseTouch = () => {};
  };
  doc.addEventListener("touchmove", hold, { capture: true, passive: false });
  doc.addEventListener("touchend", end, true);
  doc.addEventListener("touchcancel", end, true);
}

function setHovered(next: HandleTarget[]): void {
  for (const target of hovered) {
    if (!next.includes(target)) target.hover(false);
  }
  for (const target of next) {
    if (!hovered.includes(target)) target.hover(true);
  }
  hovered = next;
}

const sheets = new WeakMap<Document, { css: string; set: (css: string) => void }>();

function fallbackStyle(doc: Document, css: string): void {
  const id = "joki-resizable-style";
  let style = doc.getElementById(id) as HTMLStyleElement | null;
  if (css === "") {
    style?.remove();
    return;
  }
  if (style === null) {
    style = doc.createElement("style");
    style.id = id;
    (doc.head ?? doc.documentElement).append(style);
  }
  style.textContent = css;
}

function pageSheet(doc: Document): (css: string) => void {
  const view = doc.defaultView;
  try {
    if (view === null || typeof view.CSSStyleSheet !== "function") {
      throw new Error("CSSStyleSheet unavailable");
    }
    const sheet = new view.CSSStyleSheet();
    doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
    return (css: string) => sheet.replaceSync(css);
  } catch {
    return (css: string) => fallbackStyle(doc, css);
  }
}

function setPageStyle(doc: Document, css: string): void {
  let sheet = sheets.get(doc);
  if (sheet === undefined) {
    if (css === "") return;
    sheet = { css: "", set: pageSheet(doc) };
    sheets.set(doc, sheet);
  }
  if (sheet.css === css) return;
  sheet.css = css;
  sheet.set(css);
}

function updateCursor(doc: Document): void {
  const shown = active.length > 0 ? active : hovered;
  if (shown.length === 0 || (active.length > 0 && activeTouch)) {
    setPageStyle(doc, "");
    return;
  }
  const cursor = shown.length > 1 ? "move" : shown[0]!.cursor();
  const dragging =
    active.length > 0
      ? "user-select:none!important;-webkit-user-select:none!important}iframe{pointer-events:none!important"
      : "";
  setPageStyle(doc, `*,*::before,*::after{cursor:${cursor}!important;${dragging}}`);
}

function listen(doc: Document): void {
  if (listening.has(doc)) return;
  listening.add(doc);
  const view = doc.defaultView ?? window;
  let frame = 0;
  let point: { readonly x: number; readonly y: number; readonly coarse: boolean } | undefined;

  doc.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || isSecondaryPointer(event) || event.defaultPrevented || targets.size === 0) {
      return;
    }
    const top = event.target instanceof Element ? event.target : null;
    const mouse = event.pointerType === "mouse";
    const hits = hitTest(event.clientX, event.clientY, !mouse, top);
    if (
      hits.length === 0 ||
      (top !== null && !hits.some((hit) => hit.el.contains(top)) && pressedScrollbar(event, top))
    ) {
      return;
    }
    event.preventDefault();
    if (top !== null && !hits.some((hit) => hit.el.contains(top))) {
      swallowNextClick(doc, true);
    }
    active = hits;
    activeTouch = event.pointerType === "touch";
    if (activeTouch) holdTouch(doc);
    for (const hit of hits) {
      hit.start(event);
    }
    updateCursor(doc);
  });

  doc.addEventListener(
    "pointermove",
    (event) => {
      if (event.buttons !== 0 || active.length > 0 || targets.size === 0) return;
      point = {
        x: event.clientX,
        y: event.clientY,
        coarse: event.pointerType !== "mouse",
      };
      if (frame === 0) {
        frame = view.requestAnimationFrame(() => {
          frame = 0;
          if (point === undefined || active.length > 0) return;
          setHovered(hitTest(point.x, point.y, point.coarse, doc.elementFromPoint(point.x, point.y)));
          updateCursor(doc);
        });
      }
    },
    { passive: true },
  );

  doc.documentElement.addEventListener("pointerleave", () => {
    point = undefined;
    setHovered([]);
    updateCursor(doc);
  });
}

export function registerHandle(target: HandleTarget): () => void {
  targets.add(target);
  listen(target.el.ownerDocument);
  return () => {
    targets.delete(target);
    if (hovered.includes(target)) {
      setHovered(hovered.filter((other) => other !== target));
    }
    releaseHandle(target);
  };
}

export function releaseHandle(target: HandleTarget): void {
  active = active.filter((other) => other !== target);
  if (active.length === 0) releaseTouch();
  updateCursor(target.el.ownerDocument);
}

export function refreshCursor(doc: Document): void {
  updateCursor(doc);
}

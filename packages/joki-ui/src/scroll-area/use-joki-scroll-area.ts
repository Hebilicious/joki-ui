/* Vue Vapor composable for JokiScrollArea: bridges scrollAreaMachine with ResizeObserver
   tracking, rAF-coalesced layout reads and CSS custom property writes, RTL direction detection,
   stick-to-end growth following, and scrollbar pointer input.

   Behavioral design follows ui-sdk's scroll-area primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/scroll-area/scroll-area-view.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { onScopeDispose, shallowRef, watch } from "vue";
import { prefersReducedMotion } from "../shared/presence.js";
import { isRightToLeft } from "../shared/roving-focus.js";
import {
  attachScrollAreaController,
  type ScrollAreaController,
  type ScrollAreaFamily,
  type ScrollAreaScrollOptions,
} from "./scroll-area-context.js";
import {
  bindTabStop,
  isEditingTarget,
  registerUninherited,
  runWhenIdle,
  scrollsInsideViewport,
} from "./scroll-area-dom.js";
import {
  EDGE_TOLERANCE,
  edgesOf,
  mainAxis,
  maxScroll,
  normalizeHideDelay,
  overflows,
  scrollsTowardStart,
  thumbGeometry,
  type AxisMetrics,
  type ScrollAreaAxis,
  type ScrollAreaType,
} from "./scroll-area-geometry.js";
import {
  isAxisDragging,
  isAxisScrolling,
  isAxisVisible,
  isScrollAreaSticking,
  scrollAreaMachine,
} from "./scroll-area-machine.js";
import { createScrollbarInput } from "./scroll-area-pointer.js";

export interface JokiScrollAreaOptions {
  readonly type: () => ScrollAreaType;
  readonly scrollHideDelay: () => number;
  readonly stickToEnd: () => boolean;
  readonly controller: () => ScrollAreaController | undefined;
}

const AXES = ["x", "y"] as const;

const AXIS_VARS = {
  x: {
    thumbSize: "--joki-scroll-area-thumb-width",
    before: "--joki-scroll-area-overflow-x-start",
    after: "--joki-scroll-area-overflow-x-end",
    progress: "--joki-scroll-area-progress-x",
  },
  y: {
    thumbSize: "--joki-scroll-area-thumb-height",
    before: "--joki-scroll-area-overflow-y-start",
    after: "--joki-scroll-area-overflow-y-end",
    progress: "--joki-scroll-area-progress-y",
  },
} as const;

export const SCROLL_AREA_CONTENT_SHIELD: Readonly<Record<string, string>> = {
  "--joki-scroll-area-overflow-x-start": "initial",
  "--joki-scroll-area-overflow-x-end": "initial",
  "--joki-scroll-area-progress-x": "initial",
  "--joki-scroll-area-overflow-y-start": "initial",
  "--joki-scroll-area-overflow-y-end": "initial",
  "--joki-scroll-area-progress-y": "initial",
};

const FRAME_VARIABLES: readonly string[] = [
  AXIS_VARS.x.before,
  AXIS_VARS.x.after,
  AXIS_VARS.x.progress,
  AXIS_VARS.y.before,
  AXIS_VARS.y.after,
  AXIS_VARS.y.progress,
];

interface BoundScrollbar {
  readonly el: HTMLElement;
  readonly axis: ScrollAreaAxis;
}

function flag(value: boolean): "" | undefined {
  return value ? "" : undefined;
}

export function useJokiScrollArea(options: JokiScrollAreaOptions): ScrollAreaFamily {
  let root: HTMLElement | undefined;
  let viewport: HTMLElement | undefined;
  let destroyed = false;
  let detachController: (() => void) | undefined;

  const host = (): Window => viewport?.ownerDocument.defaultView ?? window;
  const getWindow = (): Window | undefined =>
    viewport?.ownerDocument.defaultView ?? (typeof window === "undefined" ? undefined : window);

  const scrollbars = new Set<BoundScrollbar>();
  const track: Record<ScrollAreaAxis, number> = { x: 0, y: 0 };
  const thickness: Record<ScrollAreaAxis, number> = { x: 0, y: 0 };
  let rtl = false;

  const metrics: Record<ScrollAreaAxis, AxisMetrics> = {
    x: { position: 0, client: 0, scroll: 0 },
    y: { position: 0, client: 0, scroll: 0 },
  };
  const previous: Record<ScrollAreaAxis, number> = { x: Number.NaN, y: Number.NaN };
  const written = new WeakMap<HTMLElement, Record<string, number>>();

  let frame = 0;
  let pendingResize = false;
  let stuckTo = Number.NaN;
  let touchY: number | null = null;
  let pressed = false;
  let easing = 0;

  const countedRef = shallowRef(false);
  const scrollbarsXRef = shallowRef(0);
  const scrollbarsYRef = shallowRef(0);
  const atXStartRef = shallowRef(true);
  const atXEndRef = shallowRef(true);
  const atYStartRef = shallowRef(true);
  const atYEndRef = shallowRef(true);

  const actor = useActorRef(scrollAreaMachine, {
    input: {
      initialType: options.type(),
      initialScrollHideDelay: normalizeHideDelay(options.scrollHideDelay()),
      initialStickToEnd: options.stickToEnd(),
      getWindow,
      now: () => performance.now(),
    },
  });

  const overflowXRef = useSelector(actor, (snapshot) => snapshot.context.overflowX);
  const overflowYRef = useSelector(actor, (snapshot) => snapshot.context.overflowY);
  const hoveringRef = useSelector(actor, (snapshot) => snapshot.context.hovering);
  const visibleXRef = useSelector(actor, (snapshot) => isAxisVisible(snapshot, "x"));
  const visibleYRef = useSelector(actor, (snapshot) => isAxisVisible(snapshot, "y"));
  const scrollingXRef = useSelector(actor, (snapshot) => isAxisScrolling(snapshot, "x"));
  const scrollingYRef = useSelector(actor, (snapshot) => isAxisScrolling(snapshot, "y"));
  const draggingXRef = useSelector(actor, (snapshot) => isAxisDragging(snapshot, "x"));
  const draggingYRef = useSelector(actor, (snapshot) => isAxisDragging(snapshot, "y"));
  const stickingRef = useSelector(actor, isScrollAreaSticking);

  const isAtStartState = () =>
    mainAxis({ overflowX: overflowXRef.value, overflowY: overflowYRef.value }) === "x"
      ? atXStartRef.value
      : atYStartRef.value;

  const isAtEndState = () =>
    mainAxis({ overflowX: overflowXRef.value, overflowY: overflowYRef.value }) === "x"
      ? atXEndRef.value
      : atYEndRef.value;

  const isStickingState = () => stickingRef.value;
  const cornerShown = (
    overflowX = overflowXRef.value,
    overflowY = overflowYRef.value,
  ) => overflowX && overflowY && scrollbarsXRef.value > 0 && scrollbarsYRef.value > 0;
  const endButtonShown = () => !isAtEndState() && !isStickingState();

  function measure(): void {
    const el = viewport;
    if (el === undefined) return;
    metrics.y.position = el.scrollTop;
    metrics.y.client = el.clientHeight;
    metrics.y.scroll = el.scrollHeight;
    const left = el.scrollLeft;
    if (left !== 0 && left < 0 !== rtl) {
      rtl = isRightToLeft(el);
    }
    metrics.x.position = rtl ? -left : left;
    metrics.x.client = el.clientWidth;
    metrics.x.scroll = el.scrollWidth;
  }

  function writeVar(el: HTMLElement, property: string, value: number, unit = "px"): void {
    let values = written.get(el);
    if (values === undefined) {
      values = {};
      written.set(el, values);
    }
    const rounded = Math.round(value * 100) / 100;
    if (values[property] === rounded) return;
    values[property] = rounded;
    el.style.setProperty(property, `${rounded}${unit}`);
  }

  function writeThumb(axis: ScrollAreaAxis): void {
    const geometry = thumbGeometry(metrics[axis], track[axis]);
    for (const scrollbar of scrollbars) {
      if (scrollbar.axis !== axis) continue;
      writeVar(scrollbar.el, AXIS_VARS[axis].thumbSize, geometry.size);
      writeVar(
        scrollbar.el,
        "--joki-scroll-area-thumb-offset",
        axis === "x" && rtl ? -geometry.offset : geometry.offset,
      );
    }
  }

  function writeCorner(overflowX: boolean, overflowY: boolean): void {
    if (root === undefined) return;
    const both = cornerShown(overflowX, overflowY);
    writeVar(root, "--joki-scroll-area-corner-width", both ? thickness.y : 0);
    writeVar(root, "--joki-scroll-area-corner-height", both ? thickness.x : 0);
  }

  function follow(): void {
    const snapshot = actor.getSnapshot();
    if (
      !isScrollAreaSticking(snapshot) ||
      isAxisDragging(snapshot, "x") ||
      isAxisDragging(snapshot, "y") ||
      pressed ||
      touchY !== null ||
      easing !== 0 ||
      viewport === undefined
    ) {
      return;
    }
    const max = maxScroll(metrics.y);
    if (max - metrics.y.position < EDGE_TOLERANCE) return;
    stuckTo = max;
    viewport.scrollTo({ top: max, behavior: "instant" });
    metrics.y.position = viewport.scrollTop;
  }

  function update({ resized = false } = {}): void {
    frame = 0;
    if (viewport === undefined) return;
    if (!countedRef.value) countedRef.value = true;
    measure();
    if (resized) follow();

    const nextOverflowX = overflows(metrics.x);
    const nextOverflowY = overflows(metrics.y);
    actor.send({
      type: "SYNC_OVERFLOW",
      overflowX: nextOverflowX,
      overflowY: nextOverflowY,
    });

    for (const axis of AXES) {
      const axisMetrics = metrics[axis];
      const delta = Number.isNaN(previous[axis]) ? 0 : axisMetrics.position - previous[axis];
      previous[axis] = axisMetrics.position;
      const edges = edgesOf(axisMetrics);
      if (axis === "x") {
        if (atXStartRef.value !== edges.atStart) atXStartRef.value = edges.atStart;
        if (atXEndRef.value !== edges.atEnd) atXEndRef.value = edges.atEnd;
      } else {
        if (atYStartRef.value !== edges.atStart) atYStartRef.value = edges.atStart;
        if (atYEndRef.value !== edges.atEnd) atYEndRef.value = edges.atEnd;
      }
      if (root !== undefined) {
        registerUninherited(FRAME_VARIABLES);
        writeVar(root, AXIS_VARS[axis].before, edges.before);
        writeVar(root, AXIS_VARS[axis].after, edges.after);
        writeVar(root, AXIS_VARS[axis].progress, edges.progress, "");
      }
      writeThumb(axis);
      if (delta === 0) continue;

      const ownScroll =
        axis === "y" && Math.abs(axisMetrics.position - stuckTo) < EDGE_TOLERANCE;
      if (!ownScroll) {
        actor.send({ type: "SCROLL_ACTIVITY", axis, now: performance.now() });
      }
      if (axis === "y" && options.stickToEnd()) {
        actor.send({ type: "USER_SCROLL_Y", delta, after: edges.after });
      }
    }

    writeCorner(nextOverflowX, nextOverflowY);
  }

  function schedule(resized = false): void {
    if (resized) pendingResize = true;
    if (frame !== 0 || viewport === undefined) return;
    frame = host().requestAnimationFrame(() => {
      const wasResized = pendingResize;
      pendingResize = false;
      update({ resized: wasResized });
    });
  }

  function scrollTo(
    axis: ScrollAreaAxis,
    position: number,
    behavior: ScrollBehavior = "instant",
  ): void {
    if (viewport === undefined) return;
    if (axis === "y") {
      viewport.scrollTo({ top: position, behavior });
    } else {
      viewport.scrollTo({ left: rtl ? -position : position, behavior });
    }
  }

  function stopEasing(): void {
    if (easing === 0) return;
    host().cancelAnimationFrame(easing);
    easing = 0;
  }

  function release(): void {
    stopEasing();
    if (isScrollAreaSticking(actor.getSnapshot()) && metrics.y.position > 0) {
      actor.send({ type: "RELEASE_STICK" });
    }
  }

  function easeToEnd(): void {
    const step = () => {
      easing = 0;
      if (viewport === undefined) return;
      measure();
      const gap = maxScroll(metrics.y) - metrics.y.position;
      if (gap < EDGE_TOLERANCE) {
        update();
        return;
      }
      scrollTo("y", metrics.y.position + Math.max(1, gap * 0.2));
      easing = host().requestAnimationFrame(step);
    };
    easing = host().requestAnimationFrame(step);
  }

  function scrollToEdge(
    edge: "start" | "end",
    { behavior = "smooth" }: ScrollAreaScrollOptions = {},
  ): void {
    if (viewport === undefined) return;
    const axis = mainAxis({
      overflowX: overflowXRef.value,
      overflowY: overflowYRef.value,
    });
    if (axis === "x") {
      rtl = isRightToLeft(viewport);
    }
    measure();
    const smooth = behavior === "smooth" && !prefersReducedMotion();
    stopEasing();
    if (edge === "end" && axis === "y" && options.stickToEnd()) {
      actor.send({ type: "STICK_TO_END" });
    }
    if (edge === "end" && axis === "y" && smooth) {
      easeToEnd();
      return;
    }
    scrollTo(
      axis,
      edge === "start" ? 0 : maxScroll(metrics[axis]),
      smooth ? "smooth" : "instant",
    );
  }

  function isAtEdge(edge: "start" | "end"): boolean {
    if (viewport === undefined || !viewport.isConnected) {
      return edge === "start" ? isAtStartState() : isAtEndState();
    }
    measure();
    const axis = mainAxis({
      overflowX: overflows(metrics.x),
      overflowY: overflows(metrics.y),
    });
    const edges = edgesOf(metrics[axis]);
    return edge === "start" ? edges.atStart : edges.atEnd;
  }

  function focusViewport(): void {
    const el = viewport;
    if (el === undefined) return;
    if (!el.hasAttribute("tabindex")) {
      el.setAttribute("tabindex", "-1");
      const restore = () => {
        if (el.getAttribute("tabindex") === "-1") {
          el.removeAttribute("tabindex");
        }
      };
      el.addEventListener("blur", restore, { once: true });
    }
    el.focus({ preventScroll: true });
  }

  const input = createScrollbarInput({
    viewport: () => viewport,
    metrics,
    track,
    rtl: () => rtl,
    measure,
    readDirection: () => {
      if (viewport !== undefined) rtl = isRightToLeft(viewport);
    },
    scrollTo,
    release,
    stopEasing,
    startDrag: (axis) => actor.send({ type: "DRAG_START", axis }),
    endDrag: () => actor.send({ type: "DRAG_END" }),
  });

  function countScrollbars(): void {
    if (destroyed) return;
    let x = 0;
    let y = 0;
    for (const part of scrollbars) {
      if (part.axis === "x") x += 1;
      else y += 1;
    }
    if (scrollbarsXRef.value !== x) scrollbarsXRef.value = x;
    if (scrollbarsYRef.value !== y) scrollbarsYRef.value = y;
    writeCorner(overflowXRef.value, overflowYRef.value);
  }

  function bindRoot(el: HTMLElement): () => void {
    runWhenIdle(() => registerUninherited(FRAME_VARIABLES));
    root = el;
    queueMicrotask(() => {
      if (!destroyed && root === el && el.isConnected && el.matches(":hover")) {
        actor.send({ type: "HOVER_CHANGE", hovering: true });
      }
    });
    const onEnter = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      actor.send({ type: "HOVER_CHANGE", hovering: true });
    };
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      actor.send({ type: "HOVER_CHANGE", hovering: false });
    };
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
      if (root === el) root = undefined;
    };
  }

  function bindViewport(el: HTMLElement): () => void {
    viewport = el;
    const view = el.ownerDocument.defaultView ?? window;

    const resize = new ResizeObserver(() => {
      rtl = isRightToLeft(el);
      measure();
      follow();
      schedule(true);
    });

    const observeChildren = () => {
      resize.observe(el);
      for (const child of el.children) {
        resize.observe(child);
      }
    };
    observeChildren();

    const children = new MutationObserver(() => {
      observeChildren();
      update({ resized: true });
    });
    children.observe(el, { childList: true });

    const scrollable = () => {
      const snap = actor.getSnapshot();
      return snap.context.overflowX || snap.context.overflowY;
    };
    const tabStop = bindTabStop(el, scrollable);
    let wasScrollable = scrollable();
    const stopOverflowWatch = watch(
      [overflowXRef, overflowYRef],
      () => {
        const next = scrollable();
        if (next === wasScrollable) return;
        wasScrollable = next;
        tabStop.check();
      },
      { flush: "sync" },
    );

    const onLift = () => {
      pressed = false;
      view.removeEventListener("pointerup", onLift, true);
      view.removeEventListener("pointercancel", onLift, true);
      update({ resized: true });
    };
    const onEndTouch = () => {
      touchY = null;
      update({ resized: true });
    };
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY >= 0) {
        stopEasing();
      } else if (!scrollsInsideViewport(event.target, el)) {
        release();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        !scrollsTowardStart(event.key, event.shiftKey, isEditingTarget(event.target))
      ) {
        return;
      }
      if (!scrollsInsideViewport(event.target, el)) {
        release();
      }
    };
    const onTouchStart = (event: TouchEvent) => {
      touchY = event.touches[0]?.clientY ?? null;
    };
    const onTouchMove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY;
      if (y === undefined) return;
      if (touchY !== null && y > touchY && !scrollsInsideViewport(event.target, el)) {
        release();
      }
      touchY = y;
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.button !== 0) return;
      pressed = true;
      stopEasing();
      view.addEventListener("pointerup", onLift, true);
      view.addEventListener("pointercancel", onLift, true);
    };

    const onScroll = () => schedule();
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("keydown", onKeyDown);
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("touchend", onEndTouch, { passive: true });
    el.addEventListener("touchcancel", onEndTouch, { passive: true });
    el.addEventListener("pointerdown", onPointerDown);

    return () => {
      resize.disconnect();
      children.disconnect();
      tabStop.stop();
      stopOverflowWatch();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("keydown", onKeyDown);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onEndTouch);
      el.removeEventListener("touchcancel", onEndTouch);
      el.removeEventListener("pointerdown", onPointerDown);
      view.removeEventListener("pointerup", onLift, true);
      view.removeEventListener("pointercancel", onLift, true);
      if (frame !== 0) {
        view.cancelAnimationFrame(frame);
        frame = 0;
      }
      stopEasing();
      if (viewport === el) viewport = undefined;
    };
  }

  function bindScrollbar(el: HTMLElement, axis: ScrollAreaAxis): () => void {
    const part: BoundScrollbar = { el, axis };
    scrollbars.add(part);
    queueMicrotask(countScrollbars);

    const resize = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry === undefined) return;
      const box = entry.borderBoxSize?.[0];
      const length = axis === "y" ? entry.contentRect.height : entry.contentRect.width;
      const appeared = track[axis] === 0 && length > 0;
      track[axis] = length;
      thickness[axis] = (axis === "y" ? box?.inlineSize : box?.blockSize) ?? 0;
      if (appeared && viewport !== undefined) {
        measure();
        writeThumb(axis);
      }
      schedule();
    });
    resize.observe(el);
    schedule();

    const onMouseDown = (event: MouseEvent) => event.preventDefault();
    const onPointerDown = (event: PointerEvent) => input.pressTrack(event, el, axis);

    el.addEventListener("wheel", input.forwardWheel, { passive: false });
    el.addEventListener("mousedown", onMouseDown);
    el.addEventListener("pointerdown", onPointerDown);

    return () => {
      resize.disconnect();
      el.removeEventListener("wheel", input.forwardWheel);
      el.removeEventListener("mousedown", onMouseDown);
      el.removeEventListener("pointerdown", onPointerDown);
      input.endPress(el);
      scrollbars.delete(part);
      countScrollbars();
      const recorded = written.get(el);
      if (recorded !== undefined) {
        for (const property in recorded) {
          el.style.removeProperty(property);
        }
        written.delete(el);
      }
    };
  }

  watch(
    [options.type, options.scrollHideDelay, options.stickToEnd],
    ([scrollbarType, scrollHideDelay, stickToEnd]) => {
      actor.send({ type: "SYNC_OPTIONS", scrollbarType, scrollHideDelay, stickToEnd });
      queueMicrotask(() => {
        if (!destroyed && viewport !== undefined && viewport.isConnected) {
          update({ resized: true });
        }
      });
    },
  );

  const family: ScrollAreaFamily = {
    type: options.type,
    counted: () => countedRef.value,
    scrollbarsX: () => scrollbarsXRef.value,
    scrollbarsY: () => scrollbarsYRef.value,
    overflowX: () => overflowXRef.value,
    overflowY: () => overflowYRef.value,
    atXStart: () => atXStartRef.value,
    atXEnd: () => atXEndRef.value,
    atYStart: () => atYStartRef.value,
    atYEnd: () => atYEndRef.value,
    atStart: isAtStartState,
    atEnd: isAtEndState,
    scrollingX: () => scrollingXRef.value,
    scrollingY: () => scrollingYRef.value,
    scrolling: () => scrollingXRef.value || scrollingYRef.value,
    hovering: () => hoveringRef.value,
    visibleX: () => visibleXRef.value,
    visibleY: () => visibleYRef.value,
    draggingX: () => draggingXRef.value,
    draggingY: () => draggingYRef.value,
    sticking: isStickingState,
    cornerShown: () => cornerShown(),
    endButtonShown,
    overflowAttrs: () => ({
      "data-overflow-x": flag(overflowXRef.value),
      "data-overflow-y": flag(overflowYRef.value),
    }),
    areaAttrs: () => ({
      "data-overflow-x": flag(overflowXRef.value),
      "data-overflow-y": flag(overflowYRef.value),
      "data-at-start": flag(isAtStartState()),
      "data-at-end": flag(isAtEndState()),
      "data-at-x-start": flag(atXStartRef.value),
      "data-at-x-end": flag(atXEndRef.value),
      "data-at-y-start": flag(atYStartRef.value),
      "data-at-y-end": flag(atYEndRef.value),
      "data-scrolling": flag(scrollingXRef.value || scrollingYRef.value),
      "data-hovering": flag(hoveringRef.value),
      "data-sticking": flag(isStickingState()),
    }),
    bindRoot,
    bindViewport,
    bindScrollbar,
    bindThumb: input.bindThumb,
    focusViewport,
    scrollToEnd: (scrollOptions) => scrollToEdge("end", scrollOptions),
    scrollToStart: (scrollOptions) => scrollToEdge("start", scrollOptions),
    isAtEnd: () => isAtEdge("end"),
    isAtStart: () => isAtEdge("start"),
    isSticking: isStickingState,
  };

  watch(
    options.controller,
    (controller) => {
      detachController?.();
      detachController =
        controller === undefined ? undefined : attachScrollAreaController(controller, family);
    },
    { immediate: true },
  );

  onScopeDispose(() => {
    destroyed = true;
    detachController?.();
    detachController = undefined;
  });

  return family;
}

/* Vue Vapor composable for JokiCarousel: bridges carouselMachine (autoplay, pause causes,
   interaction phases), layout measurement, seamless CSS-order looping, spring/drag motion,
   RTL-aware keyboard navigation, roving indicator tabs, and controlled/uncontrolled v-model.

   Behavioral design follows ui-sdk's carousel primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/carousel/*, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { onMounted, onScopeDispose, shallowRef, watch } from "vue";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { prefersReducedMotion } from "../shared/presence.js";
import { isRightToLeft, moveIndex, rovingStep } from "../shared/roving-focus.js";
import {
  attachCarouselController,
  type CarouselController,
  type CarouselFamily,
  type CarouselPageOptions,
  type CarouselPlayingOptions,
} from "./carousel-context.js";
import {
  clearSnapAreas,
  readCarouselLayout,
  removeSnapAreas,
  writeSnapAreas,
  type CarouselAxis,
  type CarouselSlideElement,
} from "./carousel-dom.js";
import {
  carouselPages,
  clamp,
  isSlideInView,
  nearestPage,
  stepPage,
  type CarouselAlign,
  type CarouselPage,
  type CarouselSlideBox,
  type CarouselSlidesPerPage,
} from "./carousel-layout.js";
import { createCarouselLoop } from "./carousel-loop.js";
import {
  carouselMachine,
  isCarouselPaused,
  isCarouselPlaying,
  normalizeInterval,
  normalizePage,
  readCarouselPlaybackState,
  type CarouselOrientation,
  type CarouselPageChangeDetails,
  type CarouselPageChangeReason,
  type CarouselPlayingChangeDetails,
  type CarouselPlayingChangeReason,
} from "./carousel-machine.js";
import { createCarouselMotion, type CarouselMotion } from "./carousel-motion.js";

export interface JokiCarouselOptions {
  readonly id: string;
  readonly page: () => number | undefined;
  readonly defaultPage: () => number;
  readonly onUpdatePage: (page: number) => void;
  readonly onPageChange: (page: number, details: CarouselPageChangeDetails) => void;
  readonly onPageChangeComplete: (page: number) => void;
  readonly playing: () => boolean | undefined;
  readonly defaultPlaying: () => boolean;
  readonly onUpdatePlaying: (playing: boolean) => void;
  readonly onPlayingChange: (playing: boolean, details: CarouselPlayingChangeDetails) => void;
  readonly interval: () => number;
  readonly orientation: () => CarouselOrientation;
  readonly align: () => CarouselAlign;
  readonly slidesPerPage: () => CarouselSlidesPerPage;
  readonly loop: () => boolean;
  readonly skipSnaps: () => boolean;
  readonly dragFree: () => boolean;
  readonly drag: () => boolean;
  readonly disabled: () => boolean;
  readonly controller: () => CarouselController | undefined;
}

const USER_REASONS = new Set<CarouselPageChangeReason>([
  "previous-press",
  "next-press",
  "item-press",
  "list-navigation",
  "swipe",
  "scroll",
]);

const KEEPS_ARROWS_SELECTOR =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], [role="spinbutton"], [role="listbox"], [role="grid"], [role="tablist"], [role="menu"], [role="menubar"], [role="radiogroup"], [role="tree"], [role="toolbar"]';

const TABBABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]:not([contenteditable="false"])',
].join(", ");

const MODIFIER_KEYS = /^(Meta|Control|Alt|Shift)$/;

interface ModalityTracker {
  count: number;
  keyboard: boolean;
  readonly onKeydown: (event: KeyboardEvent) => void;
  readonly onPointer: () => void;
  readonly onWindowBlur: (event: Event) => void;
}

const modalityTrackers = new WeakMap<Document, ModalityTracker>();

function acquireModality(doc: Document): () => void {
  let tracker = modalityTrackers.get(doc);
  if (tracker === undefined) {
    const view = doc.defaultView;
    const state: ModalityTracker = {
      count: 0,
      keyboard: false,
      onKeydown(event: KeyboardEvent) {
        const modifierOnly =
          event.metaKey || event.ctrlKey || event.altKey || MODIFIER_KEYS.test(event.key);
        if (event.key === "Tab" || !modifierOnly) {
          state.keyboard = true;
        }
      },
      onPointer() {
        state.keyboard = false;
      },
      onWindowBlur(event: Event) {
        if (event.target === view) {
          state.keyboard = false;
        }
      },
    };
    doc.addEventListener("keydown", state.onKeydown, true);
    doc.addEventListener("pointerdown", state.onPointer, true);
    doc.addEventListener("touchstart", state.onPointer, { capture: true, passive: true });
    view?.addEventListener("blur", state.onWindowBlur);
    modalityTrackers.set(doc, state);
    tracker = state;
  }
  tracker.count += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const current = modalityTrackers.get(doc);
    if (current === undefined) return;
    current.count -= 1;
    if (current.count > 0) return;
    doc.removeEventListener("keydown", current.onKeydown, true);
    doc.removeEventListener("pointerdown", current.onPointer, true);
    doc.removeEventListener("touchstart", current.onPointer, true);
    doc.defaultView?.removeEventListener("blur", current.onWindowBlur);
    modalityTrackers.delete(doc);
  };
}

function isKeyboardModality(doc: Document): boolean {
  return modalityTrackers.get(doc)?.keyboard === true;
}

function idPart(value: string): string {
  return value.replace(/[^A-Za-z0-9-]/g, (ch) => `_${ch.codePointAt(0)!.toString(16)}`);
}

function sortByDocumentOrder<T extends { readonly el: HTMLElement }>(entries: T[]): T[] {
  return entries.sort((a, b) => {
    if (a.el === b.el) return 0;
    const pos = a.el.compareDocumentPosition(b.el);
    return (pos & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 ? -1 : 1;
  });
}

function opensElsewhere(event: Event, el: HTMLElement | null): boolean {
  if (!(event instanceof MouseEvent) || el === null || !el.matches("a[href]")) return false;
  return (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    el.getAttribute("target") === "_blank"
  );
}

interface IndicatorRegistration {
  readonly key: string;
  readonly pageProp: () => number | undefined;
}

export function useJokiCarousel(options: JokiCarouselOptions): CarouselFamily {
  const contentId = `${options.id}-content`;
  const itemId = (key: string) => `${options.id}-slide-${idPart(key)}`;
  const indicatorId = (key: string) => `${options.id}-indicator-${idPart(key)}`;

  let mounted = false;
  let destroyed = false;
  let rootEl: HTMLElement | null = null;
  let viewportEl: HTMLElement | null = null;
  let contentEl: HTMLElement | null = null;
  let resizeObserver: ResizeObserver | undefined;
  let motion: CarouselMotion | undefined;
  let detachViewportListeners: (() => void) | undefined;
  let detachController: (() => void) | undefined;

  let layout: CarouselPage[] = [];
  let visual: number[] = [];
  let boxes: CarouselSlideBox[] = [];
  let measuredItems: HTMLElement[] = [];
  let maxScroll = 0;
  let viewportSize = 0;
  let measured = false;
  let measureQueued = false;
  let isRtl = false;
  let heading: 1 | -1 | undefined;
  let snapAreas = false;
  let writtenProgress = -1;
  const writtenItemProgress = new WeakMap<HTMLElement, number>();

  const itemElements = new Map<string, HTMLElement>();
  const indicatorElements = new Map<string, HTMLElement>();

  const registeredItems = shallowRef<readonly string[]>([]);
  const registeredIndicators = shallowRef<readonly IndicatorRegistration[]>([]);
  const pageCountRef = shallowRef<number | null>(null);
  const pagesRef = shallowRef<readonly (readonly string[])[]>([]);
  const orderRef = shallowRef<readonly string[]>([]);
  const inViewRef = shallowRef<readonly string[]>([]);
  const focusedSlideRef = shallowRef<string | null>(null);
  const snappingRef = shallowRef<boolean>(true);
  const indicatorOrderRef = shallowRef<readonly string[]>([]);

  const initialPage = normalizePage(options.page() ?? options.defaultPage());
  const initialPlaying = options.playing() ?? options.defaultPlaying();
  const initialInterval = normalizeInterval(options.interval());

  const actor = useActorRef(carouselMachine, {
    input: {
      initialPage,
      initialPlaying,
      initialInterval,
      onTick: () => {
        const count = pageCountRef.value;
        if (count !== null && count > 1) {
          go(stepPage(currentPage(), 1, count, true), "timeout", undefined, 1);
        }
      },
    },
  });

  const machinePage = useSelector(actor, (snapshot) => snapshot.context.page);
  const playingSelector = useSelector(actor, isCarouselPlaying);
  const pausedSelector = useSelector(actor, isCarouselPaused);
  const playbackStateSelector = useSelector(actor, readCarouselPlaybackState);
  const draggingSelector = useSelector(actor, (snapshot) =>
    snapshot.matches({ interaction: "dragging" }),
  );

  const currentPage = () => normalizePage(options.page() ?? machinePage.value);
  const currentPlaying = () => options.playing() ?? playingSelector.value;
  const currentPaused = () => currentPlaying() && pausedSelector.value;
  const currentPlaybackState = () => {
    if (options.playing() === false) return "idle";
    return playbackStateSelector.value;
  };

  function axis(): CarouselAxis {
    return { vertical: options.orientation() === "vertical", rtl: isRtl };
  }

  function readDirection(): boolean {
    isRtl = isRightToLeft(viewportEl ?? rootEl);
    return isRtl;
  }

  function directionChanged(): boolean {
    return measured && isRtl !== isRightToLeft(viewportEl ?? rootEl);
  }

  function followDirection(): boolean {
    if (directionChanged()) {
      measure();
    }
    return isRtl;
  }

  function orderedSlideElements(): CarouselSlideElement[] {
    const entries: CarouselSlideElement[] = [];
    for (const [key, el] of itemElements) {
      if (el.isConnected) entries.push({ key, el });
    }
    return sortByDocumentOrder(entries);
  }

  function orderedIndicatorKeys(): string[] {
    const bound: { key: string; el: HTMLElement }[] = [];
    for (const [key, el] of indicatorElements) {
      if (el.isConnected) bound.push({ key, el });
    }
    if (bound.length > 0) {
      return sortByDocumentOrder(bound).map((entry) => entry.key);
    }
    return registeredIndicators.value.map((entry) => entry.key);
  }

  function syncIndicatorOrder(): void {
    indicatorOrderRef.value = orderedIndicatorKeys();
  }

  const loop = createCarouselLoop({
    slides: orderedSlideElements,
    viewport: () => viewportEl,
    motion: () => motion,
    pages: () => layout,
    measure,
  });

  function canStep(by: 1 | -1): boolean {
    const page = currentPage();
    const count = pageCountRef.value;
    if (count === null) {
      return by === 1 || page > 1 || options.loop();
    }
    return stepPage(page, by, count, options.loop()) !== page;
  }

  function setPlaying(
    nextPlaying: boolean,
    playingOptions: CarouselPlayingOptions = {},
  ): boolean {
    const reason = playingOptions.reason ?? "imperative";
    const event = playingOptions.event;
    if (nextPlaying === currentPlaying()) return false;

    let canceled = false;
    const details: CarouselPlayingChangeDetails = {
      reason,
      event,
      cancel() {
        canceled = true;
      },
      get canceled() {
        return canceled;
      },
    };
    options.onPlayingChange(nextPlaying, details);
    if (canceled) return false;

    options.onUpdatePlaying(nextPlaying);
    if (options.playing() === undefined) {
      actor.send({ type: "SET_PLAYING", playing: nextPlaying });
    }
    return true;
  }

  function go(
    targetPage: number,
    reason: CarouselPageChangeReason,
    event?: Event,
    by?: 1 | -1,
  ): boolean {
    if (options.disabled()) return false;
    followDirection();
    const count = pageCountRef.value;
    const clamped =
      count === null ? Math.max(1, Math.floor(targetPage)) : clamp(Math.floor(targetPage), 1, count);

    if (clamped === currentPage()) return false;

    let canceled = false;
    const details: CarouselPageChangeDetails = {
      reason,
      event,
      cancel() {
        canceled = true;
      },
      get canceled() {
        return canceled;
      },
    };
    heading = by;
    options.onPageChange(clamped, details);
    if (canceled) {
      heading = undefined;
      queueMicrotask(() => followPage());
      return false;
    }

    if (USER_REASONS.has(reason) && currentPlaying()) {
      setPlaying(false, { reason: reason as CarouselPlayingChangeReason, event });
    }

    options.onUpdatePage(clamped);
    if (options.page() === undefined) {
      actor.send({ type: "SET_PAGE", page: clamped });
    }
    if (currentPage() === clamped) {
      followPage();
    } else {
      queueMicrotask(() => followPage());
    }
    heading = undefined;
    return true;
  }

  function step(by: 1 | -1, pageOptions: CarouselPageOptions = {}): boolean {
    const page = currentPage();
    const count = pageCountRef.value;
    const target = count === null ? page + by : stepPage(page, by, count, options.loop());
    return target !== page && target >= 1 && go(target, pageOptions.reason ?? "imperative", pageOptions.event, by);
  }

  function followHeld(): void {
    const snapshot = actor.getSnapshot();
    if (!snapshot.matches({ interaction: { settling: "holding" } })) return;
    const heldHeading = snapshot.context.heldHeading;
    actor.send({ type: "CONSUME_HOLD" });
    heading = heldHeading;
    followPage();
    heading = undefined;
  }

  function followPage(followOptions: { readonly animate?: boolean } = {}): void {
    const animate = followOptions.animate ?? true;
    if (
      loop.isRotating() ||
      motion === undefined ||
      !measured ||
      (animate ? motion.isPointerHeld() : motion.isHeld()) ||
      (!animate && motion.isMoving())
    ) {
      return;
    }
    const index = currentPage() - 1;
    const pageEntry = layout[index];
    if (pageEntry === undefined) return;
    if (actor.getSnapshot().matches({ interaction: { settling: "holding" } })) {
      actor.send({ type: "CONSUME_HOLD" });
    }
    if (animate && !loop.rotateToward(index, heading) && motion.isMoving()) {
      actor.send({ type: "HOLD_FOLLOW", heading });
      return;
    }
    const position = clamp(pageEntry.position, 0, maxScroll);
    if (Math.abs(motion.position() - position) >= 1 || !snappingRef.value) {
      motion.moveTo(visual.indexOf(index), { animate });
    }
  }

  function progress(): number {
    if (motion === undefined || layout.length === 0) return 0;
    const at = motion.position();
    if (!loop.isActive()) {
      return maxScroll > 0 ? clamp(at / maxScroll, 0, 1) : 0;
    }
    let stepIndex = 0;
    while (
      stepIndex < visual.length - 1 &&
      layout[visual[stepIndex + 1]!]!.position <= at + 0.5
    ) {
      stepIndex += 1;
    }
    const from = layout[visual[stepIndex]!]!.position;
    const to = stepIndex < visual.length - 1 ? layout[visual[stepIndex + 1]!]!.position : from;
    const fraction = to > from ? clamp((at - from) / (to - from), 0, 1) : 0;
    return ((visual[stepIndex]! + fraction) / layout.length) % 1;
  }

  function writeProgress(): void {
    if (rootEl === null || options.disabled()) return;
    const value = Math.round(progress() * 10_000);
    if (value === writtenProgress) return;
    writtenProgress = value;
    rootEl.style.setProperty("--joki-carousel-progress", (value / 10_000).toFixed(4));
  }

  function writeItemProgress(at: number): void {
    if (options.disabled()) return;
    for (let stepIndex = 0; stepIndex < visual.length; stepIndex++) {
      const index = visual[stepIndex]!;
      const { position, slides } = layout[index]!;
      const beforeIndex = visual[stepIndex - 1];
      const afterIndex = visual[stepIndex + 1];
      const before = beforeIndex === undefined ? undefined : layout[beforeIndex]?.position;
      const after = afterIndex === undefined ? undefined : layout[afterIndex]?.position;
      const gapBefore = before === undefined ? undefined : position - before;
      const gapAfter = after === undefined ? undefined : after - position;
      const span =
        (position > at ? (gapBefore ?? gapAfter) : (gapAfter ?? gapBefore)) || viewportSize;
      const value =
        span > 0 ? Math.round(clamp((position - at) / span, -1, 1) * 10_000) : 0;
      for (const slide of slides) {
        const el = measuredItems[slide];
        if (el === undefined || writtenItemProgress.get(el) === value) continue;
        writtenItemProgress.set(el, value);
        el.style.setProperty("--joki-carousel-item-progress", (value / 10_000).toFixed(4));
      }
    }
  }

  function writeInterval(): void {
    if (rootEl === null) return;
    rootEl.style.setProperty("--joki-carousel-interval", `${normalizeInterval(options.interval())}ms`);
  }

  function syncViewportTabStop(): void {
    if (viewportEl === null) return;
    if (options.disabled()) {
      viewportEl.removeAttribute("tabindex");
      return;
    }
    const tabbable = viewportEl.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR);
    let hasTabbable = false;
    for (const candidate of tabbable) {
      if (!candidate.closest("[inert]")) {
        hasTabbable = true;
        break;
      }
    }
    if (hasTabbable) {
      if (viewportEl.getAttribute("tabindex") === "0") {
        viewportEl.removeAttribute("tabindex");
      }
    } else if (!viewportEl.hasAttribute("tabindex")) {
      viewportEl.setAttribute("tabindex", "0");
    }
  }

  function updateInView(): void {
    if (motion === undefined) return;
    const at = motion.position();
    const order = orderRef.value;
    const inView = order.filter((_, index) => {
      const box = boxes[index];
      return box !== undefined && isSlideInView(box, at, viewportSize);
    });
    inViewRef.value = inView;
    writeProgress();
    writeItemProgress(at);
    syncViewportTabStop();
  }

  function rested(): void {
    if (motion === undefined || motion.isMoving()) return;
    loop.recenter();
    options.onPageChangeComplete(currentPage());
  }

  function onScrollRest(
    position: number,
    cause: { readonly touch: boolean; readonly event?: Event | undefined },
  ): void {
    const wasRtl = isRtl;
    let currentPos = position;
    if (followDirection() !== wasRtl && motion !== undefined) {
      currentPos = motion.position();
    }
    updateInView();
    const index = nearestPage(layout, currentPos);
    if (index === -1) return;
    const reason: CarouselPageChangeReason = cause.touch ? "swipe" : "scroll";
    if (index + 1 !== currentPage()) {
      go(index + 1, reason, cause.event);
    }
    if (!options.dragFree()) {
      followPage();
    }
    rested();
  }

  function measure(): void {
    measureQueued = false;
    if (destroyed || viewportEl === null || !viewportEl.isConnected || options.disabled()) return;

    const slides = orderedSlideElements();
    for (const { el } of slides) {
      resizeObserver?.observe(el);
    }
    measuredItems = slides.map(({ el }) => el);
    readDirection();

    const first = loop.prepare(slides, options.loop() && slides.length > 1 && motion !== undefined);
    const measuredLayout = readCarouselLayout(viewportEl, slides, axis());

    viewportSize = measuredLayout.viewportSize;
    maxScroll = measuredLayout.maxScroll;
    boxes = measuredLayout.slides.map((slide) => slide.box);

    const align = options.align();
    const slidesPerPage = options.slidesPerPage();
    const snapport = viewportSize - measuredLayout.paddingStart - measuredLayout.paddingEnd;

    layout =
      loop.layout(
        boxes,
        {
          snapport,
          paddingStart: measuredLayout.paddingStart,
          maxScroll,
          align,
          slidesPerPage,
        },
        first,
      ) ??
      carouselPages(
        {
          slides: boxes,
          snapport,
          paddingStart: measuredLayout.paddingStart,
          maxScroll,
        },
        { align, slidesPerPage },
      );

    if (first !== undefined && first > 0 && !loop.isActive()) {
      measure();
      return;
    }

    visual = layout.map((_, index) => index).sort((a, b) => layout[a]!.position - layout[b]!.position);
    const keys = measuredLayout.slides.map((slide) => slide.key);
    orderRef.value = keys;
    pagesRef.value = layout.map((page) => page.slides.map((slideIndex) => keys[slideIndex]!));
    pageCountRef.value = layout.length > 0 ? layout.length : null;

    if (slidesPerPage !== 1) {
      writeSnapAreas(slides, layout, axis().vertical);
      snapAreas = true;
    } else if (snapAreas) {
      clearSnapAreas(slides, align);
      snapAreas = false;
    }

    const page = currentPage();
    if (layout.length > 0 && page > layout.length) {
      if (measured) {
        go(layout.length, "content-resize");
      } else {
        actor.send({ type: "SET_PAGE", page: layout.length });
      }
    }

    measured = layout.length > 0;
    if (loop.isRotating()) return;

    followPage({ animate: false });
    updateInView();
    loop.recenter();
  }

  function queueMeasure(): void {
    if (measureQueued || destroyed) return;
    measureQueued = true;
    queueMicrotask(() => {
      if (!destroyed && measureQueued) measure();
    });
  }

  function pressSlide(event: MouseEvent): void {
    if (
      event.defaultPrevented ||
      options.disabled() ||
      (event.target !== contentEl && event.target !== viewportEl)
    ) {
      return;
    }
    const slides = orderedSlideElements();
    const slide = slides.find(({ el }) => {
      const box = el.getBoundingClientRect();
      return (
        event.clientX >= box.left &&
        event.clientX < box.right &&
        event.clientY >= box.top &&
        event.clientY < box.bottom
      );
    });
    if (slide === undefined) return;
    const index = pagesRef.value.findIndex((page) => page.includes(slide.key));
    if (index === -1) return;
    const box = slide.el.getBoundingClientRect();
    const viewBox = (viewportEl ?? slide.el).getBoundingClientRect();
    const { vertical, rtl } = axis();
    const ahead = vertical
      ? box.top + box.bottom > viewBox.top + viewBox.bottom
      : box.left + box.right > viewBox.left + viewBox.right !== rtl;
    go(index + 1, "item-press", event, ahead ? 1 : -1);
  }

  function attachViewport(viewport: HTMLElement): () => void {
    const cleanups: (() => void)[] = [];
    const viewportMotion = createCarouselMotion({
      viewport,
      content: () => contentEl,
      axis,
      positions: () => visual.map((index) => clamp(layout[index]!.position, 0, maxScroll)),
      maxScroll: () => maxScroll,
      viewportSize: () => viewportSize,
      skipSnaps: options.skipSnaps,
      canDrag: options.drag,
      dragFree: options.dragFree,
      reducedMotion: () => prefersReducedMotion(viewport),
      setSnapping: (snapping) => {
        const snapValue =
          !snapping || options.dragFree()
            ? "none"
            : `${options.orientation() === "vertical" ? "y" : "x"} mandatory`;
        viewport.style.setProperty("scroll-snap-type", snapValue);
        snappingRef.value = snapping;
      },
      onRelease: (visualIndex, event) => {
        const pageIndex = visual[visualIndex];
        if (pageIndex !== undefined) {
          go(pageIndex + 1, "swipe", event);
        }
      },
      onScrollRest,
      onDragChange: (dragging) => {
        actor.send({ type: dragging ? "DRAG_START" : "DRAG_END" });
        actor.send({ type: "SET_PAUSE", cause: "drag", active: dragging });
      },
      onSettlingChange: (settling) => {
        actor.send({ type: settling ? "SPRING_START" : "SETTLED" });
      },
      onSettle: () => {
        if (!options.dragFree()) {
          followPage();
        }
        rested();
      },
      onScroll: () => {
        updateInView();
        if (actor.getSnapshot().matches({ interaction: { settling: "holding" } })) {
          queueMicrotask(followHeld);
        }
      },
    });

    motion = viewportMotion;
    cleanups.push(viewportMotion.destroy, () => {
      if (motion === viewportMotion) motion = undefined;
      loop.reset(orderedSlideElements());
    });

    const onPointerDown = () => {
      followDirection();
    };
    const onTouchStart = () => actor.send({ type: "SET_PAUSE", cause: "touch", active: true });
    const onTouchEnd = () => actor.send({ type: "SET_PAUSE", cause: "touch", active: false });

    viewport.addEventListener("pointerdown", onPointerDown, true);
    viewport.addEventListener("click", pressSlide);
    viewport.addEventListener("touchstart", onTouchStart, { passive: true });
    viewport.addEventListener("touchend", onTouchEnd, { passive: true });
    viewport.addEventListener("touchcancel", onTouchEnd, { passive: true });
    cleanups.push(() => {
      viewport.removeEventListener("pointerdown", onPointerDown, true);
      viewport.removeEventListener("click", pressSlide);
      viewport.removeEventListener("touchstart", onTouchStart);
      viewport.removeEventListener("touchend", onTouchEnd);
      viewport.removeEventListener("touchcancel", onTouchEnd);
    });

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(queueMeasure);
      observer.observe(viewport);
      resizeObserver = observer;
      cleanups.push(() => {
        observer.disconnect();
        if (resizeObserver === observer) resizeObserver = undefined;
      });
    }

    measured = false;
    queueMeasure();

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }

  function syncViewportBinding(): void {
    if (viewportEl === null) return;
    if (options.disabled()) {
      detachViewportListeners?.();
      detachViewportListeners = undefined;
      return;
    }
    if (detachViewportListeners === undefined) {
      detachViewportListeners = attachViewport(viewportEl);
    }
  }

  function clearDisabledState(): void {
    const slides = orderedSlideElements();
    for (const { el } of slides) {
      el.style.removeProperty("--joki-carousel-item-progress");
      writtenItemProgress.delete(el);
    }
    if (snapAreas) {
      removeSnapAreas(slides);
      snapAreas = false;
    }
    viewportEl?.removeAttribute("tabindex");
    rootEl?.style.removeProperty("--joki-carousel-progress");
    writtenProgress = -1;
    pageCountRef.value = null;
    pagesRef.value = [];
    orderRef.value = [];
    inViewRef.value = [];
    measured = false;
  }

  function onViewportKeyDown(event: KeyboardEvent): void {
    if (
      options.disabled() ||
      event.defaultPrevented ||
      isInputMethodKeydown(event) ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Element) || target.closest(KEEPS_ARROWS_SELECTOR) !== null) return;

    const count = pageCountRef.value;
    const stepDir = rovingStep(event.key, options.orientation(), followDirection());
    if (stepDir === undefined || count === null) return;

    event.preventDefault();
    const next =
      stepDir === "first"
        ? 1
        : stepDir === "last"
          ? count
          : stepPage(currentPage(), stepDir, count, options.loop());
    const slide = orderedSlideElements().find(({ el }) => el.contains(target));
    const by = stepDir === 1 || stepDir === -1 ? stepDir : undefined;
    if (!go(next, "list-navigation", event, by) || slide === undefined) return;

    const firstKey = pagesRef.value[currentPage() - 1]?.[0];
    if (firstKey === undefined || firstKey === slide.key) return;
    const targetEl = itemElements.get(firstKey);
    if (targetEl === undefined) return;
    if (!targetEl.hasAttribute("tabindex")) {
      targetEl.setAttribute("tabindex", "-1");
    }
    focusedSlideRef.value = firstKey;
    // Clear inert/aria-hidden synchronously so `.focus()` succeeds before the reactive flush.
    targetEl.inert = false;
    targetEl.removeAttribute("aria-hidden");
    targetEl.focus({ preventScroll: true });
  }

  function indicatorPage(key: string): number {
    const registration = registeredIndicators.value.find((entry) => entry.key === key);
    const explicit = registration?.pageProp();
    if (explicit !== undefined) return explicit;
    const order =
      indicatorOrderRef.value.length > 0
        ? indicatorOrderRef.value
        : registeredIndicators.value.map((entry) => entry.key);
    return order.indexOf(key) + 1;
  }

  function indicatorHidden(key: string): boolean {
    const count = pageCountRef.value;
    const page = indicatorPage(key);
    return count !== null && page > count;
  }

  function visibleIndicatorKeys(): string[] {
    const order =
      indicatorOrderRef.value.length > 0
        ? indicatorOrderRef.value
        : registeredIndicators.value.map((entry) => entry.key);
    return order.filter((key) => !indicatorHidden(key));
  }

  function indicatorTabIndex(key: string): 0 | -1 {
    const visible = visibleIndicatorKeys();
    const page = currentPage();
    const selectedKey = visible.find((candidate) => indicatorPage(candidate) === page);
    const stopKey = selectedKey ?? visible[0];
    return stopKey === key ? 0 : -1;
  }

  function indicatorControls(key: string): string | undefined {
    const page = indicatorPage(key);
    const slides = pagesRef.value[page - 1];
    if (slides === undefined || slides.length === 0) return undefined;
    return slides.map(itemId).join(" ");
  }

  function pressIndicator(el: HTMLElement | null, key: string, event: Event): void {
    if (opensElsewhere(event, el)) return;
    const page = indicatorPage(key);
    if (el !== null && el.ownerDocument.activeElement !== el) {
      el.focus({ preventScroll: true });
    }
    if (page > 0) {
      go(page, "item-press", event);
    }
  }

  function onIndicatorKeyDown(event: KeyboardEvent): void {
    if (
      options.disabled() ||
      event.defaultPrevented ||
      isInputMethodKeydown(event) ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const visible = visibleIndicatorKeys();
    const currentKey = visible.find((key) => indicatorElements.get(key) === target);
    if (currentKey === undefined) return;

    const stepDir = rovingStep(event.key, "both", isRightToLeft(target));
    if (stepDir === undefined) return;

    event.preventDefault();
    const nextIndex = moveIndex(visible.indexOf(currentKey), stepDir, visible.length, true);
    const nextKey = visible[nextIndex];
    if (nextKey === undefined || nextKey === currentKey) return;
    const nextEl = indicatorElements.get(nextKey);
    if (nextEl === undefined) return;
    nextEl.focus({ preventScroll: true });
    if (nextEl.matches("a[href]")) {
      nextEl.click();
      return;
    }
    const page = indicatorPage(nextKey);
    if (page > 0) {
      go(page, "list-navigation", event);
    }
  }

  function itemIndex(key: string): number {
    if (orderRef.value.length > 0) {
      return orderRef.value.indexOf(key);
    }
    return registeredItems.value.indexOf(key);
  }

  function itemCount(): number {
    return orderRef.value.length > 0 ? orderRef.value.length : registeredItems.value.length;
  }

  function itemActive(key: string): boolean {
    if (pagesRef.value.length > 0) {
      return pagesRef.value[currentPage() - 1]?.includes(key) === true;
    }
    const index = registeredItems.value.indexOf(key);
    return index !== -1 && options.slidesPerPage() === 1 && index + 1 === currentPage();
  }

  function itemInView(key: string): boolean {
    if (options.disabled()) return false;
    return inViewRef.value.includes(key);
  }

  function itemHidden(key: string): boolean {
    return (
      !options.disabled() &&
      pageCountRef.value !== null &&
      !inViewRef.value.includes(key) &&
      focusedSlideRef.value !== key
    );
  }

  watch(options.page, (nextPage) => {
    if (nextPage === undefined) return;
    const normalized = normalizePage(nextPage);
    actor.send({ type: "SET_PAGE", page: normalized });
    if (!mounted) return;
    if (directionChanged()) {
      queueMeasure();
    } else {
      followPage();
    }
  });

  watch(options.playing, (nextPlaying) => {
    if (nextPlaying === undefined) return;
    actor.send({ type: "SET_PLAYING", playing: nextPlaying });
  });

  watch(options.interval, (nextInterval) => {
    actor.send({ type: "SET_INTERVAL", interval: nextInterval });
    writeInterval();
  });

  watch(options.disabled, (isDisabled) => {
    actor.send({ type: "SET_DISABLED", disabled: isDisabled });
    if (isDisabled) {
      clearDisabledState();
    }
    if (mounted) {
      syncViewportBinding();
      if (!isDisabled) queueMeasure();
    }
  });

  watch(
    () => [options.orientation(), options.align(), options.slidesPerPage(), options.loop()] as const,
    () => {
      if (mounted && !options.disabled()) queueMeasure();
    },
  );

  onMounted(() => {
    mounted = true;
    writeInterval();
    actor.send({
      type: "MOUNT",
      disabled: options.disabled(),
      reducedMotion: prefersReducedMotion(rootEl),
      controlledPlaying: options.playing() !== undefined,
    });
    syncViewportBinding();
    syncIndicatorOrder();
  });

  onScopeDispose(() => {
    destroyed = true;
    detachViewportListeners?.();
    detachViewportListeners = undefined;
    detachController?.();
    detachController = undefined;
  });

  const family: CarouselFamily = {
    id: options.id,
    contentId,
    page: currentPage,
    pageCount: () => pageCountRef.value,
    playing: currentPlaying,
    paused: currentPaused,
    playbackState: currentPlaybackState,
    orientation: options.orientation,
    align: options.align,
    slidesPerPage: options.slidesPerPage,
    skipSnaps: options.skipSnaps,
    dragFree: options.dragFree,
    drag: options.drag,
    disabled: options.disabled,
    dragging: () => draggingSelector.value,
    snapping: () => snappingRef.value,
    getPage: currentPage,
    getPageCount: () => pageCountRef.value,
    setPage: (page, pageOptions) =>
      go(page, pageOptions?.reason ?? "imperative", pageOptions?.event),
    next: (pageOptions) => step(1, pageOptions),
    previous: (pageOptions) => step(-1, pageOptions),
    canNext: () => canStep(1),
    canPrevious: () => canStep(-1),
    getProgress: progress,
    isPlaying: currentPlaying,
    isPaused: currentPaused,
    setPlaying,
    play: (playingOptions) => setPlaying(true, playingOptions),
    pause: (playingOptions) => setPlaying(false, playingOptions),

    bindRoot(el: HTMLElement): () => void {
      rootEl = el;
      writeInterval();
      const doc = el.ownerDocument;
      const releaseModality = acquireModality(doc);

      const onPointerEnter = (event: PointerEvent) => {
        if (event.pointerType === "mouse") {
          actor.send({ type: "SET_PAUSE", cause: "hover", active: true });
        }
      };
      const onPointerLeave = (event: PointerEvent) => {
        if (event.pointerType === "mouse") {
          actor.send({ type: "SET_PAUSE", cause: "hover", active: false });
        }
      };
      const onFocusIn = (event: FocusEvent) => {
        const from = event.relatedTarget instanceof Node ? event.relatedTarget : null;
        if (
          currentPlaying() &&
          !options.disabled() &&
          isKeyboardModality(doc) &&
          !(from !== null && el.contains(from))
        ) {
          setPlaying(false, { reason: "focus-in", event });
        }
      };
      const onVisibilityChange = () => {
        actor.send({
          type: "SET_PAUSE",
          cause: "hidden",
          active: doc.visibilityState === "hidden",
        });
      };

      el.addEventListener("pointerenter", onPointerEnter);
      el.addEventListener("pointerleave", onPointerLeave);
      el.addEventListener("focusin", onFocusIn);
      doc.addEventListener("visibilitychange", onVisibilityChange);

      let intersectionObserver: IntersectionObserver | undefined;
      if (typeof IntersectionObserver !== "undefined") {
        intersectionObserver = new IntersectionObserver((entries) => {
          const entry = entries[entries.length - 1];
          if (entry !== undefined) {
            actor.send({ type: "SET_PAUSE", cause: "offscreen", active: !entry.isIntersecting });
          }
        });
        intersectionObserver.observe(el);
      }

      return () => {
        el.removeEventListener("pointerenter", onPointerEnter);
        el.removeEventListener("pointerleave", onPointerLeave);
        el.removeEventListener("focusin", onFocusIn);
        doc.removeEventListener("visibilitychange", onVisibilityChange);
        intersectionObserver?.disconnect();
        releaseModality();
        if (rootEl === el) rootEl = null;
      };
    },

    bindViewport(el: HTMLElement): () => void {
      viewportEl = el;
      if (mounted) syncViewportBinding();
      return () => {
        if (viewportEl === el) {
          detachViewportListeners?.();
          detachViewportListeners = undefined;
          viewportEl = null;
        }
      };
    },

    bindContent(el: HTMLElement): () => void {
      contentEl = el;
      return () => {
        if (contentEl === el) contentEl = null;
      };
    },

    onViewportKeyDown,

    registerItem(key: string): () => void {
      if (!registeredItems.value.includes(key)) {
        registeredItems.value = [...registeredItems.value, key];
      }
      return () => {
        registeredItems.value = registeredItems.value.filter((item) => item !== key);
      };
    },

    bindItem(el: HTMLElement, key: string): () => void {
      itemElements.set(key, el);
      resizeObserver?.observe(el);

      const onFocusIn = () => {
        focusedSlideRef.value = key;
      };
      const onFocusOut = (event: FocusEvent) => {
        const next = event.relatedTarget instanceof Node ? event.relatedTarget : null;
        if (next === null || !el.contains(next)) {
          if (focusedSlideRef.value === key) focusedSlideRef.value = null;
        }
      };
      el.addEventListener("focusin", onFocusIn);
      el.addEventListener("focusout", onFocusOut);
      if (mounted && !options.disabled()) queueMeasure();

      return () => {
        el.removeEventListener("focusin", onFocusIn);
        el.removeEventListener("focusout", onFocusOut);
        resizeObserver?.unobserve(el);
        if (itemElements.get(key) === el) itemElements.delete(key);
        if (focusedSlideRef.value === key) focusedSlideRef.value = null;
        if (mounted && !options.disabled()) queueMeasure();
      };
    },

    itemId,
    itemIndex,
    itemCount,
    itemActive,
    itemInView,
    itemHidden,

    registerIndicator(key: string, pageProp: () => number | undefined): () => void {
      registeredIndicators.value = [...registeredIndicators.value, { key, pageProp }];
      return () => {
        registeredIndicators.value = registeredIndicators.value.filter((entry) => entry.key !== key);
      };
    },

    bindIndicator(el: HTMLElement, key: string): () => void {
      indicatorElements.set(key, el);
      syncIndicatorOrder();
      return () => {
        if (indicatorElements.get(key) === el) indicatorElements.delete(key);
        syncIndicatorOrder();
      };
    },

    indicatorId,
    indicatorPage,
    indicatorControls,
    indicatorTabIndex,
    indicatorHidden,
    pressIndicator,
    onIndicatorKeyDown,
  };

  watch(
    options.controller,
    (controller) => {
      detachController?.();
      detachController =
        controller === undefined ? undefined : attachCarouselController(controller, family);
    },
    { immediate: true },
  );

  return family;
}

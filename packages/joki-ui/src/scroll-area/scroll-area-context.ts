import { markRaw, shallowRef, toRaw, type InjectionKey, type ShallowRef } from "vue";
import type {
  ScrollAreaAxis,
  ScrollAreaOrientation,
  ScrollAreaType,
} from "./scroll-area-geometry.js";

export interface ScrollAreaScrollOptions {
  readonly behavior?: "smooth" | "instant" | undefined;
}

export interface ScrollAreaState {
  readonly overflowX: boolean;
  readonly overflowY: boolean;
  readonly atStart: boolean;
  readonly atEnd: boolean;
  readonly scrolling: boolean;
  readonly hovering: boolean;
  readonly sticking: boolean;
}

export interface ScrollAreaScrollbarState {
  readonly orientation: ScrollAreaOrientation;
  readonly visible: boolean;
  readonly scrolling: boolean;
  readonly hovering: boolean;
  readonly dragging: boolean;
}

export interface ScrollAreaThumbState {
  readonly orientation: ScrollAreaOrientation;
  readonly dragging: boolean;
}

export interface ScrollAreaScrollToEndState {
  readonly visible: boolean;
}

export interface ScrollAreaPublicApi {
  readonly scrollToEnd: (options?: ScrollAreaScrollOptions) => void;
  readonly scrollToStart: (options?: ScrollAreaScrollOptions) => void;
  readonly isAtEnd: () => boolean;
  readonly isAtStart: () => boolean;
  readonly isSticking: () => boolean;
}

export interface ScrollAreaFamily extends ScrollAreaPublicApi {
  readonly type: () => ScrollAreaType;
  readonly counted: () => boolean;
  readonly scrollbarsX: () => number;
  readonly scrollbarsY: () => number;
  readonly overflowX: () => boolean;
  readonly overflowY: () => boolean;
  readonly atStart: () => boolean;
  readonly atEnd: () => boolean;
  readonly scrollingX: () => boolean;
  readonly scrollingY: () => boolean;
  readonly scrolling: () => boolean;
  readonly hovering: () => boolean;
  readonly visibleX: () => boolean;
  readonly visibleY: () => boolean;
  readonly draggingX: () => boolean;
  readonly draggingY: () => boolean;
  readonly sticking: () => boolean;
  readonly cornerShown: () => boolean;
  readonly endButtonShown: () => boolean;
  readonly areaAttrs: () => Record<string, string | undefined>;
  readonly bindRoot: (el: HTMLElement) => () => void;
  readonly bindViewport: (el: HTMLElement) => () => void;
  readonly bindScrollbar: (el: HTMLElement, axis: ScrollAreaAxis) => () => void;
  readonly bindThumb: (el: HTMLElement, axis: ScrollAreaAxis) => () => void;
  readonly focusViewport: () => void;
}

export interface ScrollAreaScrollbarContext {
  readonly orientation: () => ScrollAreaOrientation;
}

export const SCROLL_AREA: InjectionKey<ScrollAreaFamily> = Symbol("joki-scroll-area");

export const SCROLL_AREA_SCROLLBAR: InjectionKey<ScrollAreaScrollbarContext> = Symbol(
  "joki-scroll-area-scrollbar",
);

declare const SCROLL_AREA_CONTROLLER_BRAND: unique symbol;

export interface ScrollAreaController extends ScrollAreaPublicApi {
  readonly [SCROLL_AREA_CONTROLLER_BRAND]: true;
}

const scrollAreaControllers = new WeakMap<
  ScrollAreaController,
  ShallowRef<ScrollAreaPublicApi | null>
>();

export function attachScrollAreaController(
  controller: ScrollAreaController,
  api: ScrollAreaPublicApi,
): () => void {
  const slot = scrollAreaControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function createScrollAreaController(): ScrollAreaController {
  const api = shallowRef<ScrollAreaPublicApi | null>(null);
  const raw: ScrollAreaPublicApi = {
    scrollToEnd: (options) => api.value?.scrollToEnd(options),
    scrollToStart: (options) => api.value?.scrollToStart(options),
    isAtEnd: () => api.value?.isAtEnd() ?? false,
    isAtStart: () => api.value?.isAtStart() ?? false,
    isSticking: () => api.value?.isSticking() ?? false,
  };
  const controller = markRaw(raw) as ScrollAreaController;
  scrollAreaControllers.set(controller, api);
  return controller;
}

import { shallowRef, type InjectionKey } from "vue";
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
  readonly atXStart: () => boolean;
  readonly atXEnd: () => boolean;
  readonly atYStart: () => boolean;
  readonly atYEnd: () => boolean;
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
  readonly overflowAttrs: () => Record<string, string | undefined>;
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

const CONTROLLER_FAMILY = Symbol("joki-scroll-area-controller-family");

export interface ScrollAreaController extends ScrollAreaPublicApi {
  readonly [CONTROLLER_FAMILY]: { value: ScrollAreaFamily | null };
}

export function attachScrollAreaController(
  controller: ScrollAreaController,
  family: ScrollAreaFamily,
): () => void {
  controller[CONTROLLER_FAMILY].value = family;
  return () => {
    if (controller[CONTROLLER_FAMILY].value === family) {
      controller[CONTROLLER_FAMILY].value = null;
    }
  };
}

export function createScrollAreaController(): ScrollAreaController {
  const family = shallowRef<ScrollAreaFamily | null>(null);
  return {
    [CONTROLLER_FAMILY]: family,
    scrollToEnd: (options) => family.value?.scrollToEnd(options),
    scrollToStart: (options) => family.value?.scrollToStart(options),
    isAtEnd: () => family.value?.isAtEnd() ?? true,
    isAtStart: () => family.value?.isAtStart() ?? true,
    isSticking: () => family.value?.isSticking() ?? false,
  };
}

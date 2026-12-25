import type { InjectionKey } from "vue";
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

export interface ScrollAreaFamily {
  readonly scrollToEnd: (options?: ScrollAreaScrollOptions) => void;
  readonly scrollToStart: (options?: ScrollAreaScrollOptions) => void;
  readonly isAtEnd: () => boolean;
  readonly isAtStart: () => boolean;
  readonly isSticking: () => boolean;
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

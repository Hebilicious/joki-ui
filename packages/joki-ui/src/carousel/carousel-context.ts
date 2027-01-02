import { computed, markRaw, shallowRef, toRaw, type ComputedRef, type InjectionKey, type ShallowRef } from "vue";
import { useFamily } from "../shared/context.js";
import type { CarouselAlign, CarouselSlidesPerPage } from "./carousel-layout.js";

export type CarouselOrientation = "horizontal" | "vertical";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type CarouselPageChangeReason =
  | "previous-press"
  | "next-press"
  | "item-press"
  | "list-navigation"
  | "swipe"
  | "scroll"
  | "timeout"
  | "content-resize"
  | "imperative"
  | (string & {});

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type CarouselPlayingChangeReason =
  | "toggle-press"
  | "focus-in"
  | "previous-press"
  | "next-press"
  | "item-press"
  | "list-navigation"
  | "swipe"
  | "scroll"
  | "imperative"
  | (string & {});

export interface CarouselPageChangeDetails {
  readonly reason: CarouselPageChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface CarouselPlayingChangeDetails {
  readonly reason: CarouselPlayingChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export type CarouselPlaybackState = "idle" | "playing" | "paused";

export interface CarouselPageOptions {
  readonly reason?: CarouselPageChangeReason | undefined;
  readonly event?: Event | undefined;
}

export interface CarouselPlayingOptions {
  readonly reason?: CarouselPlayingChangeReason | undefined;
  readonly event?: Event | undefined;
}

export interface CarouselPublicApi {
  readonly getPage: () => number;
  readonly getPageCount: () => number | null;
  readonly setPage: (page: number, options?: CarouselPageOptions) => boolean;
  readonly next: (options?: CarouselPageOptions) => boolean;
  readonly previous: (options?: CarouselPageOptions) => boolean;
  readonly canNext: () => boolean;
  readonly canPrevious: () => boolean;
  readonly getProgress: () => number;
  readonly isPlaying: () => boolean;
  readonly isPaused: () => boolean;
  readonly setPlaying: (playing: boolean, options?: CarouselPlayingOptions) => boolean;
  readonly play: (options?: CarouselPlayingOptions) => boolean;
  readonly pause: (options?: CarouselPlayingOptions) => boolean;
}

export interface CarouselFamily extends CarouselPublicApi {
  readonly id: string;
  readonly contentId: string;
  readonly playbackState: () => CarouselPlaybackState;
  readonly orientation: () => CarouselOrientation;
  readonly align: () => CarouselAlign;
  readonly slidesPerPage: () => CarouselSlidesPerPage;
  readonly skipSnaps: () => boolean;
  readonly dragFree: () => boolean;
  readonly drag: () => boolean;
  readonly disabled: () => boolean;
  readonly dragging: () => boolean;
  readonly snapping: () => boolean;
  readonly bindRoot: (el: HTMLElement) => () => void;
  readonly bindViewport: (el: HTMLElement) => () => void;
  readonly bindContent: (el: HTMLElement) => () => void;
  readonly onViewportKeyDown: (event: KeyboardEvent) => void;
  readonly registerItem: (key: string) => () => void;
  readonly bindItem: (el: HTMLElement, key: string) => () => void;
  readonly itemId: (key: string) => string;
  readonly itemIndex: (key: string) => number;
  readonly itemCount: () => number;
  readonly itemActive: (key: string) => boolean;
  readonly itemInView: (key: string) => boolean;
  readonly itemHidden: (key: string) => boolean;
  readonly registerIndicator: (key: string, pageProp: () => number | undefined) => () => void;
  readonly bindIndicator: (el: HTMLElement, key: string) => () => void;
  readonly indicatorId: (key: string) => string;
  readonly indicatorPage: (key: string) => number;
  readonly indicatorControls: (key: string) => string | undefined;
  readonly indicatorTabIndex: (key: string) => 0 | -1;
  readonly indicatorHidden: (key: string) => boolean;
  readonly pressIndicator: (el: HTMLElement | null, key: string, event: Event) => void;
  readonly onIndicatorKeyDown: (event: KeyboardEvent) => void;
}

export const CAROUSEL: InjectionKey<CarouselFamily> = Symbol("joki-carousel");

declare const CAROUSEL_CONTROLLER_BRAND: unique symbol;

export interface CarouselController extends CarouselPublicApi {
  readonly [CAROUSEL_CONTROLLER_BRAND]: true;
}

const carouselControllers = new WeakMap<CarouselController, ShallowRef<CarouselFamily | null>>();

export function attachCarouselController(
  controller: CarouselController,
  family: CarouselFamily,
): () => void {
  const slot = carouselControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = family;
  return () => {
    if (slot.value === family) {
      slot.value = null;
    }
  };
}

export function useCarouselPart(
  controller: () => CarouselController | undefined,
  part: string,
): ComputedRef<CarouselFamily | null> {
  const injected = controller() === undefined ? useFamily(CAROUSEL, part, "JokiCarousel") : null;
  return computed(() => {
    const bound = controller();
    return (bound === undefined ? null : (carouselControllers.get(toRaw(bound))?.value ?? null)) ?? injected;
  });
}

export function createCarouselController(): CarouselController {
  const family = shallowRef<CarouselFamily | null>(null);
  const raw: CarouselPublicApi = {
    getPage: () => family.value?.getPage() ?? 1,
    getPageCount: () => family.value?.getPageCount() ?? null,
    setPage: (page, options) => family.value?.setPage(page, options) ?? false,
    next: (options) => family.value?.next(options) ?? false,
    previous: (options) => family.value?.previous(options) ?? false,
    canNext: () => family.value?.canNext() ?? false,
    canPrevious: () => family.value?.canPrevious() ?? false,
    getProgress: () => family.value?.getProgress() ?? 0,
    isPlaying: () => family.value?.isPlaying() ?? false,
    isPaused: () => family.value?.isPaused() ?? false,
    setPlaying: (playing, options) => family.value?.setPlaying(playing, options) ?? false,
    play: (options) => family.value?.play(options) ?? false,
    pause: (options) => family.value?.pause(options) ?? false,
  };
  const controller = markRaw(raw) as CarouselController;
  carouselControllers.set(controller, family);
  return controller;
}

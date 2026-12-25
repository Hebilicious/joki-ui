/* Seamless CSS-order track rotation for looping carousels without cloning or moving DOM nodes.

   Adapted from ui-sdk's carousel loop module (https://github.com/vercel-labs/ui,
   packages/core/src/components/carousel/carousel-loop.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { clearSlideOrder, writeSlideOrder, type CarouselSlideElement } from "./carousel-dom.js";
import {
  canLoop,
  loopPages,
  loopRotation,
  measureTrack,
  nearestPage,
  type CarouselLoopView,
  type CarouselPage,
  type CarouselSlideBox,
  type CarouselTrack,
} from "./carousel-layout.js";
import type { CarouselMotion } from "./carousel-motion.js";

export interface CarouselLoopOptions {
  readonly slides: () => readonly CarouselSlideElement[];
  readonly viewport: () => HTMLElement | null;
  readonly motion: () => CarouselMotion | undefined;
  readonly pages: () => readonly CarouselPage[];
  readonly measure: () => void;
}

export function createCarouselLoop(options: CarouselLoopOptions) {
  let track: CarouselTrack | null = null;
  let view: CarouselLoopView | undefined;
  let firstKey: string | null = null;
  let ordered = false;
  let rotating = false;
  let unsupported = false;

  const shownFirst = (slides: readonly CarouselSlideElement[]) =>
    Math.max(
      0,
      slides.findIndex((slide) => slide.key === firstKey),
    );

  function resetOrder(slides: readonly CarouselSlideElement[]): void {
    firstKey = null;
    if (!ordered) return;
    ordered = false;
    clearSlideOrder(slides);
  }

  function rotate(
    to?: { readonly page: number; readonly heading: 1 | -1 },
    rotateOptions: { readonly lazy?: boolean } = {},
  ): boolean {
    const motion = options.motion();
    if (track === null || view === undefined || motion === undefined || motion.isHeld()) {
      return true;
    }
    const slides = options.slides();
    const first = shownFirst(slides);
    const position = motion.position();
    const pick = loopRotation(track, view, { position, first }, to, rotateOptions);
    if (pick === null || pick.first === first) {
      return pick !== null;
    }
    const targetSlide = slides[pick.first];
    if (targetSlide === undefined) return false;
    const key = targetSlide.key;
    firstKey = key;
    rotating = true;
    const viewport = options.viewport();
    const previousSnap = viewport?.style.getPropertyValue("scroll-snap-type") ?? "";
    if (viewport !== null) {
      viewport.style.setProperty("scroll-snap-type", "none");
    }
    try {
      options.measure();
      if (firstKey === key) {
        motion.shift(position, pick.delta);
      }
    } finally {
      rotating = false;
      if (viewport !== null) {
        if (previousSnap) {
          viewport.style.setProperty("scroll-snap-type", previousSnap);
        } else {
          viewport.style.removeProperty("scroll-snap-type");
        }
      }
    }
    return true;
  }

  return {
    isActive: () => track !== null,
    isRotating: () => rotating,

    prepare(slides: readonly CarouselSlideElement[], loops: boolean): number | undefined {
      if (!loops || unsupported) {
        resetOrder(slides);
        return undefined;
      }
      const first = shownFirst(slides);
      if (first > 0) {
        writeSlideOrder(slides, first);
        ordered = true;
      } else if (ordered) {
        ordered = false;
        clearSlideOrder(slides);
      }
      return first;
    },

    layout(
      boxes: readonly CarouselSlideBox[],
      next: CarouselLoopView,
      first: number | undefined,
    ): CarouselPage[] | null {
      view = next;
      track = first === undefined ? null : measureTrack(boxes, first);
      if (first !== undefined && first > 0 && track === null) {
        unsupported = true;
      }
      if (track !== null && !canLoop(track, view)) {
        track = null;
      }
      if (first !== undefined && first > 0 && track === null) {
        firstKey = null;
      }
      return track === null ? null : loopPages(track, view, first ?? 0);
    },

    reset(slides: readonly CarouselSlideElement[]): void {
      resetOrder(slides);
      unsupported = false;
    },

    rotateToward(index: number, heading?: 1 | -1): boolean {
      const motion = options.motion();
      if (track === null || motion === undefined) return true;
      const pages = options.pages();
      const targetPage = pages[index];
      if (targetPage === undefined || pages.length === 0) return true;
      const at = motion.position();
      const nearest = nearestPage(pages, at);
      const ahead = (index - nearest + pages.length) % pages.length;
      const way =
        ahead === 0
          ? Math.sign(targetPage.position - at)
          : (heading ?? (ahead <= pages.length / 2 ? 1 : -1));
      return rotate({ page: index, heading: way < 0 ? -1 : 1 }, { lazy: true });
    },

    recenter(): void {
      if (track !== null && !rotating && !options.motion()?.isMoving()) {
        rotate();
      }
    },
  };
}

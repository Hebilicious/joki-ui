/* DOM layout measurement, CSS order rotation, and snap-area margin writes for JokiCarousel.

   Adapted from ui-sdk's carousel DOM and layout helpers (https://github.com/vercel-labs/ui,
   packages/core/src/components/carousel/carousel-dom.ts and foundation/platform/layout.ts,
   commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc.,
   licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { layoutOrigin, layoutSize } from "../shared/layout.js";
import type { CarouselAlign, CarouselPage, CarouselSlideBox } from "./carousel-layout.js";

export interface CarouselAxis {
  readonly vertical: boolean;
  readonly rtl: boolean;
}

export interface CarouselSlideElement {
  readonly el: HTMLElement;
  readonly key: string;
}

export interface CarouselLayoutMeasurement {
  readonly slides: readonly { readonly key: string; readonly box: CarouselSlideBox }[];
  readonly viewportSize: number;
  readonly maxScroll: number;
  readonly paddingStart: number;
  readonly paddingEnd: number;
}

const SNAP_MARGINS = ["scroll-margin-block-start", "scroll-margin-inline-start"] as const;

function parsePx(value: string): number {
  return Number.parseFloat(value) || 0;
}

export function readCarouselLayout(
  viewport: HTMLElement,
  slides: readonly CarouselSlideElement[],
  axis: CarouselAxis,
): CarouselLayoutMeasurement {
  const { vertical, rtl } = axis;
  const view = viewport.ownerDocument.defaultView;
  const style = view === null ? null : view.getComputedStyle(viewport);
  const size = vertical ? viewport.clientHeight : viewport.clientWidth;
  const origin = layoutOrigin(viewport);
  return {
    slides: slides.map(({ el, key }) => {
      const at = layoutOrigin(el);
      const box = layoutSize(el);
      const left = at.x - origin.x - viewport.clientLeft;
      const top = at.y - origin.y - viewport.clientTop;
      if (vertical) {
        return { key, box: { start: top, size: box.height } };
      }
      return {
        key,
        box: { start: rtl ? size - left - box.width : left, size: box.width },
      };
    }),
    viewportSize: size,
    maxScroll: Math.max(0, (vertical ? viewport.scrollHeight : viewport.scrollWidth) - size),
    paddingStart:
      style === null
        ? 0
        : parsePx(
            vertical
              ? style.scrollPaddingTop
              : rtl
                ? style.scrollPaddingRight
                : style.scrollPaddingLeft,
          ),
    paddingEnd:
      style === null
        ? 0
        : parsePx(
            vertical
              ? style.scrollPaddingBottom
              : rtl
                ? style.scrollPaddingLeft
                : style.scrollPaddingRight,
          ),
  };
}

export function writeSlideOrder(slides: readonly CarouselSlideElement[], first: number): void {
  const count = slides.length;
  for (let index = 0; index < count; index++) {
    const el = slides[index]!.el;
    const order = (index - first + count) % count;
    if (order !== 0) {
      el.style.order = String(order);
    } else {
      el.style.removeProperty("order");
    }
  }
}

export function clearSlideOrder(slides: readonly CarouselSlideElement[]): void {
  for (const { el } of slides) {
    el.style.removeProperty("order");
  }
}

export function writeSnapAreas(
  slides: readonly CarouselSlideElement[],
  pages: readonly CarouselPage[],
  vertical: boolean,
): void {
  const [marginProperty, crossProperty] = vertical
    ? SNAP_MARGINS
    : [SNAP_MARGINS[1], SNAP_MARGINS[0]];
  const leaders = new Map(pages.map((page) => [page.leader, page.margin]));
  for (let index = 0; index < slides.length; index++) {
    const el = slides[index]!.el;
    el.style.removeProperty(crossProperty);
    const margin = leaders.get(index);
    if (margin === undefined) {
      el.style.setProperty("scroll-snap-align", "none");
      el.style.removeProperty(marginProperty);
      continue;
    }
    el.style.setProperty("scroll-snap-align", "start");
    el.style.setProperty(marginProperty, `${Math.round(margin * 100) / 100}px`);
  }
}

export function clearSnapAreas(
  slides: readonly CarouselSlideElement[],
  align: CarouselAlign,
): void {
  for (const { el } of slides) {
    el.style.setProperty("scroll-snap-align", align);
    for (const property of SNAP_MARGINS) {
      el.style.removeProperty(property);
    }
  }
}

export function removeSnapAreas(slides: readonly CarouselSlideElement[]): void {
  for (const { el } of slides) {
    el.style.removeProperty("scroll-snap-align");
    for (const property of SNAP_MARGINS) {
      el.style.removeProperty(property);
    }
  }
}

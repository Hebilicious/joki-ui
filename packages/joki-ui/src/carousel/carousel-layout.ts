/* Pure carousel page grouping, alignment, seamless loop track geometry, and visibility math.

   Adapted from ui-sdk's carousel layout module (https://github.com/vercel-labs/ui,
   packages/core/src/components/carousel/carousel-layout.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

export type CarouselAlign = "start" | "center" | "end";

export type CarouselSlidesPerPage = number | "auto";

export interface CarouselSlideBox {
  readonly start: number;
  readonly size: number;
}

export interface CarouselGeometry {
  readonly slides: readonly CarouselSlideBox[];
  readonly snapport: number;
  readonly paddingStart: number;
  readonly maxScroll: number;
}

export interface CarouselPage {
  readonly slides: readonly number[];
  readonly position: number;
  readonly leader: number;
  readonly margin: number;
}

export interface CarouselTrack {
  readonly sizes: readonly number[];
  readonly gap: number;
  readonly start: number;
}

export interface CarouselLoopView {
  readonly snapport: number;
  readonly paddingStart: number;
  readonly maxScroll: number;
  readonly align: CarouselAlign;
  readonly slidesPerPage: CarouselSlidesPerPage;
}

const MERGE_DISTANCE = 1;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function groupSlides(
  slides: readonly CarouselSlideBox[],
  snapport: number,
  count: CarouselSlidesPerPage,
): number[][] {
  const groups: number[][] = [];
  if (count !== "auto") {
    const size = Math.max(1, Math.floor(count));
    for (let index = 0; index < slides.length; index += size) {
      groups.push(slides.slice(index, index + size).map((_, offset) => index + offset));
    }
    return groups;
  }
  for (let index = 0; index < slides.length; index++) {
    const group = groups[groups.length - 1];
    const first = group === undefined ? undefined : slides[group[0]!];
    const current = slides[index]!;
    const end = current.start + current.size;
    if (first !== undefined && end - first.start <= snapport + 0.5) {
      group!.push(index);
    } else {
      groups.push([index]);
    }
  }
  return groups;
}

function alignOffset(align: CarouselAlign, snapport: number, size: number): number {
  if (align === "start") return 0;
  return align === "center" ? (snapport - size) / 2 : snapport - size;
}

export function carouselPages(
  geometry: CarouselGeometry,
  options: { readonly align: CarouselAlign; readonly slidesPerPage: CarouselSlidesPerPage },
): CarouselPage[] {
  const { slides, snapport, paddingStart, maxScroll } = geometry;
  const pages: { slides: number[]; position: number; leader: number; margin: number }[] = [];
  for (const group of groupSlides(slides, snapport, options.slidesPerPage)) {
    const first = slides[group[0]!]!;
    const last = slides[group[group.length - 1]!]!;
    const margin = alignOffset(options.align, snapport, last.start + last.size - first.start);
    const position = clamp(first.start - margin - paddingStart, 0, maxScroll);
    const previous = pages[pages.length - 1];
    if (previous !== undefined && Math.abs(position - previous.position) < MERGE_DISTANCE) {
      previous.slides.push(...group);
      continue;
    }
    pages.push({ slides: [...group], position, leader: group[0]!, margin });
  }
  return pages;
}

export function placeSlides(track: CarouselTrack, first: number): CarouselSlideBox[] {
  const count = track.sizes.length;
  const boxes = Array.from<CarouselSlideBox>({ length: count });
  let at = track.start;
  for (let step = 0; step < count; step++) {
    const index = (first + step) % count;
    const size = track.sizes[index]!;
    boxes[index] = { start: at, size };
    at += size + track.gap;
  }
  return boxes;
}

export function measureTrack(slides: readonly CarouselSlideBox[], first: number): CarouselTrack | null {
  if (slides.length < 2) return null;
  const lead = slides[first];
  const next = slides[(first + 1) % slides.length];
  if (lead === undefined || next === undefined) return null;
  const track: CarouselTrack = {
    sizes: slides.map((slide) => slide.size),
    gap: next.start - lead.start - lead.size,
    start: lead.start,
  };
  const placed = placeSlides(track, first);
  return placed.every((box, index) => Math.abs(box.start - slides[index]!.start) < 1) ? track : null;
}

function loopGroups(track: CarouselTrack, view: CarouselLoopView): number[][] {
  return groupSlides(placeSlides(track, 0), view.snapport, view.slidesPerPage);
}

function loopPage(
  boxes: readonly CarouselSlideBox[],
  group: readonly number[],
  view: CarouselLoopView,
): CarouselPage {
  const first = boxes[group[0]!]!;
  const last = boxes[group[group.length - 1]!]!;
  const margin = alignOffset(view.align, view.snapport, last.start + last.size - first.start);
  return {
    slides: [...group],
    position: first.start - margin - view.paddingStart,
    leader: group[0]!,
    margin,
  };
}

export function canLoop(track: CarouselTrack, view: CarouselLoopView): boolean {
  const groups = loopGroups(track, view);
  if (groups.length < 2) return false;
  const boxes = placeSlides(track, 0);
  const length = track.sizes.reduce((sum, size) => sum + size + track.gap, 0);
  let step = 0;
  for (let index = 0; index < groups.length; index++) {
    const group = groups[index]!;
    const next = groups[(index + 1) % groups.length]!;
    step = Math.max(step, (boxes[next[0]!]!.start - boxes[group[0]!]!.start + length) % length);
  }
  return view.maxScroll >= 2 * step - 1;
}

export function loopPages(
  track: CarouselTrack,
  view: CarouselLoopView,
  first: number,
): CarouselPage[] {
  const boxes = placeSlides(track, first);
  return loopGroups(track, view).map((group) => loopPage(boxes, group, view));
}

export function loopRotation(
  track: CarouselTrack,
  view: CarouselLoopView,
  at: { readonly position: number; readonly first: number },
  to?: { readonly page: number; readonly heading: 1 | -1 },
  options: { readonly lazy?: boolean } = {},
): { readonly first: number; readonly delta: number } | null {
  const groups = loopGroups(track, view);
  const now = placeSlides(track, at.first);
  const edge = at.position + view.paddingStart;
  let anchor = at.first;
  for (let index = 0; index < now.length; index++) {
    const box = now[index]!;
    if (box.start <= edge + 0.5 && box.start > now[anchor]!.start) {
      anchor = index;
    }
  }
  const leaders = groups.map((group) => group[0]!);
  if (leaders.includes(at.first)) {
    leaders.unshift(at.first);
  }
  let best: { first: number; delta: number; room: number } | null = null;
  for (const first of leaders) {
    const boxes = first === at.first ? now : placeSlides(track, first);
    const delta = boxes[anchor]!.start - now[anchor]!.start;
    const position = at.position + delta;
    let room = Math.min(position, view.maxScroll - position);
    if (to !== undefined) {
      const targetGroup = groups[to.page];
      if (targetGroup === undefined) continue;
      const target = loopPage(boxes, targetGroup, view).position;
      if ((target - position) * to.heading < -0.5) {
        continue;
      }
      room = Math.min(room, target, view.maxScroll - target);
    }
    if (room < -0.5) {
      continue;
    }
    if (best === null || room > best.room + 0.5) {
      best = { first, delta, room };
    }
    if (options.lazy === true && first === at.first) {
      break;
    }
  }
  return best === null ? null : { first: best.first, delta: best.delta };
}

export function nearestPage(pages: readonly { readonly position: number }[], position: number): number {
  let best = -1;
  for (let index = 0; index < pages.length; index++) {
    if (
      best === -1 ||
      Math.abs(pages[index]!.position - position) < Math.abs(pages[best]!.position - position)
    ) {
      best = index;
    }
  }
  return best;
}

export function isSlideInView(
  slide: CarouselSlideBox,
  position: number,
  viewport: number,
): boolean {
  const shown =
    Math.min(slide.start + slide.size, position + viewport) - Math.max(slide.start, position);
  return shown >= Math.min(slide.size, viewport) / 2 - 0.5;
}

export function stepPage(page: number, by: 1 | -1, count: number, loop: boolean): number {
  const next = page + by;
  if (next >= 1 && next <= count) return next;
  if (!loop || count < 2) return page;
  return next < 1 ? count : 1;
}

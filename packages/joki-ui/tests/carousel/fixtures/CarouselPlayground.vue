<script setup lang="ts">
import { computed, shallowRef } from "vue";
import {
  JokiCarousel,
  JokiCarouselContent,
  JokiCarouselIndicator,
  JokiCarouselIndicatorGroup,
  JokiCarouselItem,
  JokiCarouselNext,
  JokiCarouselPlayToggle,
  JokiCarouselPrevious,
  JokiCarouselViewport,
  type CarouselAlign,
  type CarouselController,
  type CarouselOrientation,
  type CarouselPageChangeDetails,
  type CarouselPlayingChangeDetails,
  type CarouselSlidesPerPage,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly page?: number | undefined;
    readonly defaultPage?: number;
    readonly playing?: boolean | undefined;
    readonly defaultPlaying?: boolean;
    readonly interval?: number;
    readonly orientation?: CarouselOrientation;
    readonly align?: CarouselAlign;
    readonly slidesPerPage?: CarouselSlidesPerPage;
    readonly loop?: boolean;
    readonly skipSnaps?: boolean;
    readonly dragFree?: boolean;
    readonly drag?: boolean;
    readonly disabled?: boolean;
    readonly controller?: CarouselController | undefined;
    readonly slidesCount?: number;
    readonly perView?: number;
    readonly showPlayToggle?: boolean;
    readonly showIndicators?: boolean;
    readonly showExternalControls?: boolean;
    readonly includeInputOnSlide?: number | undefined;
    readonly cancelPage?: number | undefined;
    readonly onPageChange?: ((page: number, details: CarouselPageChangeDetails) => void) | undefined;
    readonly onPageChangeComplete?: ((page: number) => void) | undefined;
    readonly onPlayingChange?: ((playing: boolean, details: CarouselPlayingChangeDetails) => void) | undefined;
    readonly onUpdatePage?: ((page: number) => void) | undefined;
    readonly onUpdatePlaying?: ((playing: boolean) => void) | undefined;
  }>(),
  {
    page: undefined,
    defaultPage: 1,
    playing: undefined,
    defaultPlaying: false,
    interval: 5000,
    orientation: "horizontal",
    align: "start",
    slidesPerPage: 1,
    loop: false,
    skipSnaps: false,
    dragFree: false,
    drag: true,
    disabled: false,
    controller: undefined,
    slidesCount: 5,
    perView: 1,
    showPlayToggle: true,
    showIndicators: true,
    showExternalControls: false,
    includeInputOnSlide: undefined,
    cancelPage: undefined,
  },
);

const PRODUCTS = [
  { id: 1, name: "Desk lamp", link: "View desk lamp" },
  { id: 2, name: "Ceramic mug", link: "View ceramic mug" },
  { id: 3, name: "Oak shelf", link: "View oak shelf" },
  { id: 4, name: "Wool throw", link: "View wool throw" },
  { id: 5, name: "Linen shade", link: "View linen shade" },
] as const;

const slides = computed(() =>
  Array.from({ length: props.slidesCount }, (_, index) => {
    const preset = PRODUCTS[index];
    return preset ?? { id: index + 1, name: `Slide item ${index + 1}`, link: `View item ${index + 1}` };
  }),
);

const lastPage = shallowRef("");
const lastReason = shallowRef("");
const restedOn = shallowRef("");
const lastPlayingReason = shallowRef("");
const clickedLink = shallowRef("");

const viewportSizeStyle = computed(() =>
  props.orientation === "vertical"
    ? { width: "320px", height: "160px" }
    : { width: "400px", height: "160px" },
);

const slideSizeStyle = computed(() => {
  return props.orientation === "vertical"
    ? { height: `${160 / props.perView}px`, width: "100%", boxSizing: "border-box" as const }
    : { width: `${100 / props.perView}%`, height: "160px", boxSizing: "border-box" as const };
});

function handlePageChange(nextPage: number, details: CarouselPageChangeDetails): void {
  if (props.cancelPage !== undefined && nextPage === props.cancelPage) {
    details.cancel();
    return;
  }
  lastPage.value = String(nextPage);
  lastReason.value = details.reason;
  props.onPageChange?.(nextPage, details);
}

function handlePageChangeComplete(settledPage: number): void {
  restedOn.value = String(settledPage);
  props.onPageChangeComplete?.(settledPage);
}

function handlePlayingChange(nextPlaying: boolean, details: CarouselPlayingChangeDetails): void {
  lastPlayingReason.value = details.reason;
  props.onPlayingChange?.(nextPlaying, details);
}
</script>

<template>
  <div class="carousel-fixture">
    <button type="button">Before</button>

    <JokiCarousel
      v-slot="{ playing }"
      class="carousel-root"
      aria-label="Featured products"
      :page="props.page"
      :default-page="props.defaultPage"
      :playing="props.playing"
      :default-playing="props.defaultPlaying"
      :interval="props.interval"
      :orientation="props.orientation"
      :align="props.align"
      :slides-per-page="props.slidesPerPage"
      :loop="props.loop"
      :skip-snaps="props.skipSnaps"
      :drag-free="props.dragFree"
      :drag="props.drag"
      :disabled="props.disabled"
      :controller="props.controller"
      @page-change="handlePageChange"
      @page-change-complete="handlePageChangeComplete"
      @playing-change="handlePlayingChange"
      @update:page="(value) => props.onUpdatePage?.(value)"
      @update:playing="(value) => props.onUpdatePlaying?.(value)"
    >
      <JokiCarouselPlayToggle
        v-if="props.showPlayToggle"
        class="carousel-play-toggle"
        :aria-label="playing ? 'Stop slide rotation' : 'Start slide rotation'"
      >
        {{ playing ? "Pause" : "Play" }}
      </JokiCarouselPlayToggle>

      <JokiCarouselViewport class="carousel-viewport" :style="viewportSizeStyle">
        <JokiCarouselContent class="carousel-content">
          <JokiCarouselItem
            v-for="(slide, index) in slides"
            :key="slide.id"
            class="carousel-slide"
            :style="slideSizeStyle"
          >
            <p>{{ slide.name }}</p>
            <a
              :href="`#product-${slide.id}`"
              @click.prevent="clickedLink = slide.link"
            >
              {{ slide.link }}
            </a>
            <input
              v-if="props.includeInputOnSlide === index"
              type="text"
              aria-label="Gift note"
            />
          </JokiCarouselItem>
        </JokiCarouselContent>
      </JokiCarouselViewport>

      <JokiCarouselPrevious class="carousel-previous" aria-label="Previous slide">
        Previous
      </JokiCarouselPrevious>
      <JokiCarouselNext class="carousel-next" aria-label="Next slide">
        Next
      </JokiCarouselNext>

      <JokiCarouselIndicatorGroup
        v-if="props.showIndicators"
        class="carousel-indicators"
        aria-label="Choose a slide"
      >
        <JokiCarouselIndicator
          v-for="(slide, index) in slides"
          :key="slide.id"
          class="carousel-indicator"
          :aria-label="`Slide ${index + 1}`"
        >
          {{ index + 1 }}
        </JokiCarouselIndicator>
      </JokiCarouselIndicatorGroup>
    </JokiCarousel>

    <div v-if="props.showExternalControls && props.controller">
      <JokiCarouselNext :controller="props.controller" aria-label="Next from outside">
        External Next
      </JokiCarouselNext>
      <button type="button" @click="props.controller.setPage(4)">Show page 4</button>
    </div>

    <button type="button">After</button>

    <output aria-label="Last page">{{ lastPage }}</output>
    <output aria-label="Last reason">{{ lastReason }}</output>
    <output aria-label="Rested on">{{ restedOn }}</output>
    <output aria-label="Last playing reason">{{ lastPlayingReason }}</output>
    <output aria-label="Clicked link">{{ clickedLink }}</output>
  </div>
</template>

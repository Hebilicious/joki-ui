<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { CAROUSEL, type CarouselController } from "./carousel-context.js";
import type { CarouselAlign, CarouselSlidesPerPage } from "./carousel-layout.js";
import type {
  CarouselOrientation,
  CarouselPageChangeDetails,
  CarouselPlayingChangeDetails,
} from "./carousel-machine.js";
import { useJokiCarousel } from "./use-joki-carousel.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: {
    readonly page: number;
    readonly pageCount: number | null;
    readonly playing: boolean;
    readonly paused: boolean;
    readonly orientation: CarouselOrientation;
    readonly canPrevious: boolean;
    readonly canNext: boolean;
  }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly page?: number | undefined;
    readonly defaultPage?: number | undefined;
    readonly playing?: boolean | undefined;
    readonly defaultPlaying?: boolean | undefined;
    readonly interval?: number | undefined;
    readonly orientation?: CarouselOrientation | undefined;
    readonly align?: CarouselAlign | undefined;
    readonly slidesPerPage?: CarouselSlidesPerPage | undefined;
    readonly loop?: boolean | undefined;
    readonly skipSnaps?: boolean | undefined;
    readonly dragFree?: boolean | undefined;
    readonly drag?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly controller?: CarouselController | undefined;
    readonly as?: PolymorphicAs | undefined;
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
    as: "div",
  },
);

const emit = defineEmits<{
  "update:page": [page: number];
  pageChange: [page: number, details: CarouselPageChangeDetails];
  pageChangeComplete: [page: number];
  "update:playing": [playing: boolean];
  playingChange: [playing: boolean, details: CarouselPlayingChangeDetails];
}>();

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");

const carousel = useJokiCarousel({
  id: `joki-carousel-${useId()}`,
  page: () => props.page,
  defaultPage: () => props.defaultPage,
  onUpdatePage: (page) => emit("update:page", page),
  onPageChange: (page, details) => emit("pageChange", page, details),
  onPageChangeComplete: (page) => emit("pageChangeComplete", page),
  playing: () => props.playing,
  defaultPlaying: () => props.defaultPlaying,
  onUpdatePlaying: (playing) => emit("update:playing", playing),
  onPlayingChange: (playing, details) => emit("playingChange", playing, details),
  interval: () => props.interval,
  orientation: () => props.orientation,
  align: () => props.align,
  slidesPerPage: () => props.slidesPerPage,
  loop: () => props.loop,
  skipSnaps: () => props.skipSnaps,
  dragFree: () => props.dragFree,
  drag: () => props.drag,
  disabled: () => props.disabled,
  controller: () => props.controller,
});

provideFamily(CAROUSEL, carousel);

let unbind: (() => void) | undefined;

onMounted(() => {
  if (root.value !== null) {
    unbind = carousel.bindRoot(root.value);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

const bindings = computed(() =>
  mergeProps(
    {
      role: carousel.disabled() ? undefined : "region",
      "aria-roledescription": carousel.disabled() ? undefined : "carousel",
      "data-orientation": carousel.orientation(),
      "data-state": carousel.playbackState(),
      "data-disabled": carousel.disabled() ? "" : undefined,
    },
    attrs,
  ),
);

defineExpose({
  getPage: carousel.getPage,
  getPageCount: carousel.getPageCount,
  setPage: carousel.setPage,
  next: carousel.next,
  previous: carousel.previous,
  canNext: carousel.canNext,
  canPrevious: carousel.canPrevious,
  getProgress: carousel.getProgress,
  isPlaying: carousel.isPlaying,
  isPaused: carousel.isPaused,
  setPlaying: carousel.setPlaying,
  play: carousel.play,
  pause: carousel.pause,
});
</script>

<template>
  <component :is="props.as" ref="root" v-bind="bindings">
    <slot
      :page="carousel.getPage()"
      :page-count="carousel.getPageCount()"
      :playing="carousel.isPlaying()"
      :paused="carousel.isPaused()"
      :orientation="carousel.orientation()"
      :can-previous="carousel.canPrevious()"
      :can-next="carousel.canNext()"
    />
  </component>
</template>

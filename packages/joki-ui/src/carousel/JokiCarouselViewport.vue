<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { CAROUSEL } from "./carousel-context.js";
import type { CarouselOrientation } from "./carousel-machine.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly orientation: CarouselOrientation; readonly dragging: boolean }): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const attrs = useAttrs();
const carousel = useFamily(CAROUSEL, "JokiCarouselViewport", "JokiCarousel");
const viewport = useTemplateRef<HTMLElement>("viewport");

let unbind: (() => void) | undefined;

onMounted(() => {
  if (viewport.value !== null) {
    unbind = carousel.bindViewport(viewport.value);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

const viewportStyle = computed(() => {
  if (carousel.disabled()) return undefined;
  const vertical = carousel.orientation() === "vertical";
  const overflow = carousel.drag() ? "auto" : "hidden";
  const snapType =
    !carousel.snapping() || carousel.dragFree()
      ? "none"
      : `${vertical ? "y" : "x"} mandatory`;
  return {
    position: "relative",
    overflowX: vertical ? "hidden" : overflow,
    overflowY: vertical ? overflow : "hidden",
    scrollSnapType: snapType,
    ...(vertical
      ? { overscrollBehaviorY: "contain" }
      : { overscrollBehaviorX: "contain" }),
  };
});

const bindings = computed(() =>
  mergeProps(
    {
      "data-orientation": carousel.orientation(),
      "data-dragging": carousel.dragging() ? "" : undefined,
      style: viewportStyle.value,
      onKeydown: carousel.onViewportKeyDown,
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" ref="viewport" v-bind="bindings">
    <slot :orientation="carousel.orientation()" :dragging="carousel.dragging()" />
  </component>
</template>

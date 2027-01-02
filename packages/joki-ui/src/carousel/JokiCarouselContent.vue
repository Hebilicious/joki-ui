<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { CAROUSEL } from "./carousel-context.js";
import type { CarouselOrientation } from "./carousel-machine.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly orientation: CarouselOrientation }): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const attrs = useAttrs();
const carousel = useFamily(CAROUSEL, "JokiCarouselContent", "JokiCarousel");
const content = useTemplateRef<HTMLElement>("content");

let unbind: (() => void) | undefined;

onMounted(() => {
  if (content.value !== null) {
    unbind = carousel.bindContent(content.value);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

const contentStyle = computed(() => {
  if (carousel.disabled()) return undefined;
  return carousel.orientation() === "vertical"
    ? { display: "var(--joki-carousel-display, flex)", flexDirection: "column" as const }
    : { display: "var(--joki-carousel-display, flex)" };
});

const bindings = computed(() =>
  mergeProps(
    {
      id: carousel.contentId,
      "aria-live": carousel.disabled() ? undefined : carousel.isPlaying() ? "off" : "polite",
      "aria-atomic": carousel.disabled() ? undefined : "false",
      "data-orientation": carousel.orientation(),
      style: contentStyle.value,
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" ref="content" v-bind="bindings">
    <slot :orientation="carousel.orientation()" />
  </component>
</template>

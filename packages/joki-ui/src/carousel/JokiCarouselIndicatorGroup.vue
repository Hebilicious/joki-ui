<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { CAROUSEL, readControllerFamily, type CarouselController } from "./carousel-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly page: number; readonly pageCount: number | null }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly controller?: CarouselController | undefined;
    readonly as?: string;
  }>(),
  { controller: undefined, as: "div" },
);

const attrs = useAttrs();
const injected =
  props.controller === undefined
    ? useFamily(CAROUSEL, "JokiCarouselIndicatorGroup", "JokiCarousel")
    : null;
const carousel = computed(() => readControllerFamily(props.controller) ?? injected);

const bindings = computed(() => {
  const current = carousel.value;
  return mergeProps(
    {
      role: "tablist",
      hidden: current?.disabled() || undefined,
      onKeydown: (event: KeyboardEvent) => {
        carousel.value?.onIndicatorKeyDown(event);
      },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :page="carousel?.page() ?? 1" :page-count="carousel?.pageCount() ?? null" />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useCarouselPart, type CarouselController } from "./carousel-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly page: number; readonly pageCount: number | null }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly controller?: CarouselController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { controller: undefined, as: "div" },
);

const attrs = useAttrs();
const carousel = useCarouselPart(() => props.controller, "JokiCarouselIndicatorGroup");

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
    <slot :page="carousel?.getPage() ?? 1" :page-count="carousel?.getPageCount() ?? null" />
  </component>
</template>

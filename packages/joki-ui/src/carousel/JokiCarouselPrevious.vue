<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { CAROUSEL, readControllerFamily, type CarouselController } from "./carousel-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly disabled: boolean }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly controller?: CarouselController | undefined;
    readonly as?: string;
  }>(),
  { controller: undefined, as: "button" },
);

const attrs = useAttrs();
const injected =
  props.controller === undefined
    ? useFamily(CAROUSEL, "JokiCarouselPrevious", "JokiCarousel")
    : null;
const carousel = computed(() => readControllerFamily(props.controller) ?? injected);

const stepDisabled = computed(() => {
  const current = carousel.value;
  return current === null ? true : !current.canPrevious();
});

const bindings = computed(() => {
  const current = carousel.value;
  return mergeProps(
    {
      type: props.as === "button" ? "button" : undefined,
      "aria-controls": current?.contentId,
      "aria-disabled": stepDisabled.value ? "true" : undefined,
      "data-disabled": stepDisabled.value ? "" : undefined,
      hidden: current?.disabled() || undefined,
      onClick: (event: MouseEvent) => {
        if (event.defaultPrevented || stepDisabled.value) return;
        carousel.value?.previous({ reason: "previous-press", event });
      },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :disabled="stepDisabled" />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { CAROUSEL, readControllerFamily, type CarouselController } from "./carousel-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly playing: boolean; readonly paused: boolean }): unknown;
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
    ? useFamily(CAROUSEL, "JokiCarouselPlayToggle", "JokiCarousel")
    : null;
const carousel = computed(() => readControllerFamily(props.controller) ?? injected);

const playing = computed(() => carousel.value?.playing() ?? false);
const paused = computed(() => carousel.value?.paused() ?? false);

const bindings = computed(() => {
  const current = carousel.value;
  return mergeProps(
    {
      type: props.as === "button" ? "button" : undefined,
      "aria-controls": current?.contentId,
      "data-state": current?.playbackState() ?? "idle",
      hidden: current?.disabled() || undefined,
      onClick: (event: MouseEvent) => {
        if (event.defaultPrevented) return;
        const active = carousel.value;
        if (active === null) return;
        active.setPlaying(!active.isPlaying(), { reason: "toggle-press", event });
      },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :playing="playing" :paused="paused" />
  </component>
</template>

<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { useCarouselPart, type CarouselController } from "./carousel-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly playing: boolean; readonly paused: boolean }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly controller?: CarouselController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { controller: undefined, as: "button" },
);

const attrs = useAttrs();
const [element, vEl] = usePolymorphicElement();
const carousel = useCarouselPart(() => props.controller, "JokiCarouselPlayToggle");

const playing = computed(() => carousel.value?.isPlaying() ?? false);
const paused = computed(() => carousel.value?.isPaused() ?? false);

const bindings = computed(() => {
  const current = carousel.value;
  return buildActionBindings({
    as: props.as,
    element: element.value,
    attrs,
    extra: {
      "aria-controls": current?.contentId,
      "data-state": current?.playbackState() ?? "idle",
      hidden: current?.disabled() || undefined,
    },
    onPress: (event) => {
      const active = carousel.value;
      if (active === null) return;
      active.setPlaying(!active.isPlaying(), { reason: "toggle-press", event });
    },
  });
});
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :playing="playing" :paused="paused" />
  </component>
</template>

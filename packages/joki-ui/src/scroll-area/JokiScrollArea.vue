<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import {
  SCROLL_AREA,
  type ScrollAreaController,
  type ScrollAreaState,
} from "./scroll-area-context.js";
import { DEFAULT_HIDE_DELAY_MS, type ScrollAreaType } from "./scroll-area-geometry.js";
import { useJokiScrollArea } from "./use-joki-scroll-area.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ScrollAreaState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly type?: ScrollAreaType | undefined;
    readonly scrollHideDelay?: number | undefined;
    readonly stickToEnd?: boolean | undefined;
    readonly controller?: ScrollAreaController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    type: "hover",
    scrollHideDelay: DEFAULT_HIDE_DELAY_MS,
    stickToEnd: false,
    controller: undefined,
    as: "div",
  },
);

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");

const scrollArea = useJokiScrollArea({
  type: () => props.type,
  scrollHideDelay: () => props.scrollHideDelay,
  stickToEnd: () => props.stickToEnd,
  controller: () => props.controller,
});

provideFamily(SCROLL_AREA, scrollArea);

let unbind: (() => void) | undefined;

onMounted(() => {
  if (root.value !== null) {
    unbind = scrollArea.bindRoot(root.value);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

const bindings = computed(() =>
  mergeProps(
    {
      ...scrollArea.areaAttrs(),
      style: { position: "relative" },
    },
    attrs,
  ),
);

defineExpose({
  scrollToEnd: scrollArea.scrollToEnd,
  scrollToStart: scrollArea.scrollToStart,
  isAtEnd: scrollArea.isAtEnd,
  isAtStart: scrollArea.isAtStart,
  isSticking: scrollArea.isSticking,
});
</script>

<template>
  <component :is="props.as" ref="root" v-bind="bindings">
    <slot
      :overflow-x="scrollArea.overflowX()"
      :overflow-y="scrollArea.overflowY()"
      :at-start="scrollArea.atStart()"
      :at-end="scrollArea.atEnd()"
      :scrolling="scrollArea.scrolling()"
      :hovering="scrollArea.hovering()"
      :sticking="scrollArea.sticking()"
    />
  </component>
</template>

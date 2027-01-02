<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { SCROLL_AREA, type ScrollAreaState } from "./scroll-area-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ScrollAreaState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "div",
  },
);

const attrs = useAttrs();
const viewport = useTemplateRef<HTMLElement>("viewport");
const scrollArea = useFamily(SCROLL_AREA, "JokiScrollAreaViewport", "JokiScrollArea");

let unbind: (() => void) | undefined;

onMounted(() => {
  if (viewport.value !== null) {
    unbind = scrollArea.bindViewport(viewport.value);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

const bindings = computed(() => {
  const hideNative = !scrollArea.counted() || scrollArea.scrollbarsX() + scrollArea.scrollbarsY() > 0;
  return mergeProps(
    {
      ...scrollArea.areaAttrs(),
      style: {
        overflow: "auto",
        scrollbarWidth: hideNative ? "none" : undefined,
      },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" ref="viewport" v-bind="bindings">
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

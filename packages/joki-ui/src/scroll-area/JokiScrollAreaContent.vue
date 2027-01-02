<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { SCROLL_AREA, type ScrollAreaState } from "./scroll-area-context.js";
import { SCROLL_AREA_CONTENT_SHIELD } from "./use-joki-scroll-area.js";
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
const scrollArea = useFamily(SCROLL_AREA, "JokiScrollAreaContent", "JokiScrollArea");

const bindings = computed(() =>
  mergeProps(
    {
      ...scrollArea.areaAttrs(),
      style: {
        ...SCROLL_AREA_CONTENT_SHIELD,
        minWidth: scrollArea.scrollbarsX() > 0 ? "fit-content" : undefined,
      },
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="bindings">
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

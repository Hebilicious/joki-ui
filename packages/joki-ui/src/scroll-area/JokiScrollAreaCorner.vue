<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { SCROLL_AREA } from "./scroll-area-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "div",
  },
);

const attrs = useAttrs();
const scrollArea = useFamily(SCROLL_AREA, "JokiScrollAreaCorner", "JokiScrollArea");

const bindings = computed(() =>
  mergeProps(
    {
      "aria-hidden": "true",
      style: {
        position: "absolute",
        bottom: "0",
        insetInlineEnd: "0",
        width: "var(--joki-scroll-area-corner-width)",
        height: "var(--joki-scroll-area-corner-height)",
        display: scrollArea.cornerShown() ? undefined : "none",
      },
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { SCROLL_AREA } from "./scroll-area-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  {
    as: "div",
  },
);

const attrs = useAttrs();
const scrollArea = useFamily(SCROLL_AREA, "JokiScrollAreaCorner", "JokiScrollArea");

const bindings = computed(() => {
  const show =
    scrollArea.overflowX() &&
    scrollArea.overflowY() &&
    scrollArea.scrollbarsX() > 0 &&
    scrollArea.scrollbarsY() > 0;
  return mergeProps(
    {
      "aria-hidden": "true",
      style: {
        position: "absolute",
        bottom: "0",
        insetInlineEnd: "0",
        width: "var(--joki-scroll-area-corner-width)",
        height: "var(--joki-scroll-area-corner-height)",
        display: show ? undefined : "none",
      },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot />
  </component>
</template>

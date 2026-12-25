<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, provide, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { IN_TOOLTIP_CONTENT, TOOLTIP } from "./tooltip-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const attrs = useAttrs();
const tooltip = useFamily(TOOLTIP, "JokiTooltipContent", "JokiTooltip");
provide(IN_TOOLTIP_CONTENT, true);
const element = useTemplateRef<HTMLElement>("content");

const bindings = computed(() => {
  const merged = mergeProps(tooltip.content, attrs);
  if (!tooltip.present.value) {
    return mergeProps(merged, { hidden: "", style: { display: "none" } });
  }
  return merged;
});

onMounted(() => {
  tooltip.elements.panel.value = element.value;
});

onBeforeUnmount(() => {
  tooltip.elements.panel.value = null;
});
</script>

<template>
  <component :is="props.as" ref="content" v-bind="bindings">
    <slot :open="tooltip.open.value" :instant="tooltip.instant.value" />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, provide, useAttrs, useTemplateRef } from "vue";
import { bindPanel, useFamily } from "../shared/context.js";
import { IN_TOOLTIP_CONTENT, TOOLTIP } from "./tooltip-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      open: boolean;
      instant: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const attrs = useAttrs();
const tooltip = useFamily(TOOLTIP, "JokiTooltipContent", "JokiTooltip");
provide(IN_TOOLTIP_CONTENT, true);
const element = useTemplateRef<HTMLElement>("content");
bindPanel(tooltip.elements, element, attrs);

const bindings = computed(() => {
  const merged = mergeProps(tooltip.content, attrs);
  if (!tooltip.present.value) {
    return mergeProps(merged, { hidden: "", style: { display: "none" } });
  }
  return merged;
});
</script>

<template>
  <component :is="props.as" ref="content" v-bind="bindings">
    <slot :open="tooltip.open.value" :instant="tooltip.instant.value" />
  </component>
</template>

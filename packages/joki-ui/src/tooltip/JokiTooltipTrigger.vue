<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, onUpdated, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { usePolymorphicElement, isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { mergeIdTokens, TOOLTIP } from "./tooltip-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const tooltip = useFamily(TOOLTIP, "JokiTooltipTrigger", "JokiTooltip");
const [element, vEl] = usePolymorphicElement();

const bindings = computed(() => {
  const base = {
    type: isTag(props.as, "button") ? "button" : undefined,
    ...tooltip.trigger,
  };
  const merged = mergeProps(base, attrs);
  const labelledBy = mergeIdTokens(attrs["aria-labelledby"], tooltip.trigger["aria-labelledby"]);
  const describedBy = mergeIdTokens(attrs["aria-describedby"], tooltip.trigger["aria-describedby"]);
  merged["aria-labelledby"] = labelledBy;
  merged["aria-describedby"] = describedBy;
  return merged;
});

onMounted(() => {
  tooltip.triggerElement.value = element.value;
  tooltip.inspectTrigger(element.value);
});

onUpdated(() => {
  tooltip.triggerElement.value = element.value;
  tooltip.inspectTrigger(element.value);
});

onBeforeUnmount(() => {
  tooltip.triggerElement.value = null;
});

defineExpose({ focus: () => (element.value ?? tooltip.elements.trigger())?.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :open="tooltip.open.value" />
  </component>
</template>

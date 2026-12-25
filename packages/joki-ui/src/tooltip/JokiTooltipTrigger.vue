<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, onUpdated, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { TOOLTIP } from "./tooltip-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const attrs = useAttrs();
const tooltip = useFamily(TOOLTIP, "JokiTooltipTrigger", "JokiTooltip");
const element = useTemplateRef<HTMLElement>("trigger");

function mergeIdTokens(first: unknown, second: string | undefined): string | undefined {
  const existing = typeof first === "string" ? first.trim() : "";
  if (second === undefined) return existing !== "" ? existing : undefined;
  if (existing === "") return second;
  const tokens = existing.split(/\s+/);
  return tokens.includes(second) ? existing : `${existing} ${second}`;
}

const bindings = computed(() => {
  const base = {
    type: props.as === "button" ? "button" : undefined,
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
  <component :is="props.as" ref="trigger" v-bind="bindings">
    <slot :open="tooltip.open.value" />
  </component>
</template>

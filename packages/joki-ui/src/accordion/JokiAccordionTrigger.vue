<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { ACCORDION_ITEM } from "./accordion-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const item = useFamily(ACCORDION_ITEM, "JokiAccordionTrigger", "JokiAccordionItem");
const trigger = useTemplateRef<HTMLElement>("trigger");

defineExpose({ focus: () => trigger.value?.focus() });
</script>

<template>
  <summary ref="trigger" v-bind="item.trigger">
    <slot :open="item.open.value" />
  </summary>
</template>

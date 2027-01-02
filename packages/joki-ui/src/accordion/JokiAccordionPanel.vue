<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { ACCORDION_ITEM } from "./accordion-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const item = useFamily(ACCORDION_ITEM, "JokiAccordionPanel", "JokiAccordionItem");
const element = useTemplateRef<HTMLElement>("panel");
onMounted(() => {
  item.panelElement.value = element.value;
});
onBeforeUnmount(() => {
  item.panelElement.value = null;
});
</script>

<template>
  <component :is="props.as" ref="panel" v-bind="item.panel">
    <slot />
  </component>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { COLLAPSIBLE } from "./collapsible-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const collapsible = useFamily(COLLAPSIBLE, "JokiCollapsiblePanel", "JokiCollapsible");
const element = useTemplateRef<HTMLElement>("panel");
onMounted(() => {
  collapsible.panelElement.value = element.value;
});
onBeforeUnmount(() => {
  collapsible.panelElement.value = null;
});
</script>

<template>
  <component :is="props.as" ref="panel" v-bind="collapsible.panel">
    <slot />
  </component>
</template>

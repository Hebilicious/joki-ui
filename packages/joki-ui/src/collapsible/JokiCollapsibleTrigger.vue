<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { COLLAPSIBLE } from "./collapsible-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const collapsible = useFamily(COLLAPSIBLE, "JokiCollapsibleTrigger", "JokiCollapsible");
const trigger = useTemplateRef<HTMLElement>("trigger");

defineExpose({ focus: () => trigger.value?.focus() });
</script>

<!-- A `<details>` takes its first `<summary>` child as its control, so this part is always a `<summary>`. -->
<template>
  <summary ref="trigger" v-bind="collapsible.trigger">
    <slot :open="collapsible.open.value" />
  </summary>
</template>

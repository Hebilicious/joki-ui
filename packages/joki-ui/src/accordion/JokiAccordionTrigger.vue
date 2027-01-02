<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { ACCORDION_ITEM } from "./accordion-context.js";

const item = useFamily(ACCORDION_ITEM, "JokiAccordionTrigger", "JokiAccordionItem");
</script>

<template>
  <summary v-bind="item.trigger">
    <slot :open="item.open.value" />
  </summary>
</template>

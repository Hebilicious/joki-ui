<script setup lang="ts">
import JokiCollapsibleTrigger from "../collapsible/JokiCollapsibleTrigger.vue";
import { useFamily } from "../shared/context.js";
import { ACCORDION_ITEM } from "./accordion-context.js";

useFamily(ACCORDION_ITEM, "JokiAccordionTrigger", "JokiAccordionItem");
</script>

<template>
  <JokiCollapsibleTrigger v-slot="slotProps">
    <slot v-bind="slotProps" />
  </JokiCollapsibleTrigger>
</template>

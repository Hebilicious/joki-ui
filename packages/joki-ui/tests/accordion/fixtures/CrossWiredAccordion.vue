<script setup lang="ts">
import {
  JokiAccordion,
  JokiAccordionItem,
  JokiAccordionPanel,
  JokiAccordionTrigger,
  JokiCollapsible,
  JokiCollapsibleTrigger,
} from "../../../src/index.js";

const props = defineProps<{ readonly mode: "trigger-in-collapsible" | "panel-in-collapsible" | "collapsible-trigger-in-accordion" }>();
</script>

<template>
  <JokiCollapsible v-if="props.mode === 'trigger-in-collapsible'">
    <JokiAccordionTrigger>Leak</JokiAccordionTrigger>
  </JokiCollapsible>
  <JokiCollapsible v-else-if="props.mode === 'panel-in-collapsible'">
    <JokiAccordionPanel>Leak</JokiAccordionPanel>
  </JokiCollapsible>
  <JokiAccordion v-else>
    <JokiAccordionItem value="one">
      <JokiCollapsibleTrigger>Leak</JokiCollapsibleTrigger>
    </JokiAccordionItem>
  </JokiAccordion>
</template>

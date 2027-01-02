<script setup lang="ts">
import { JokiAccordionPanel, JokiAccordionTrigger, JokiCollapsible } from "../../../src/index.js";

const props = defineProps<{ readonly part: "trigger" | "panel" }>();
</script>

<template>
  <JokiCollapsible>
    <JokiAccordionTrigger v-if="props.part === 'trigger'">Leak</JokiAccordionTrigger>
    <JokiAccordionPanel v-else>Leak</JokiAccordionPanel>
  </JokiCollapsible>
</template>

<script setup lang="ts">
import { ref } from "vue";
import {
  JokiAccordion,
  JokiAccordionItem,
  JokiAccordionTrigger,
  JokiAccordionPanel,
} from "../../../src/index.js";
const props = withDefaults(
  defineProps<{ multiple?: boolean; collapsible?: boolean; disabled?: boolean }>(),
  { collapsible: true },
);
const values = ref<string[]>(["Shipping"]);
</script>
<template>
  <JokiAccordion
    v-model="values"
    :multiple="props.multiple"
    :collapsible="props.collapsible"
    :disabled="props.disabled"
  >
    <JokiAccordionItem
      v-for="item in ['Shipping', 'Returns', 'Fees']"
      :key="item"
      :value="item"
      :disabled="item === 'Fees'"
    >
      <JokiAccordionTrigger>{{ item }}</JokiAccordionTrigger>
      <JokiAccordionPanel>About {{ item }}</JokiAccordionPanel>
    </JokiAccordionItem>
  </JokiAccordion>
  <button @click="values = ['Returns']">Show returns</button>
  <output>{{ values.join(",") }}</output>
</template>

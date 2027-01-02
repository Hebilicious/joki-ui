<script setup lang="ts">
import { computed } from "vue";
import JokiCollapsible from "../collapsible/JokiCollapsible.vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { ACCORDION, ACCORDION_ITEM } from "./accordion-context.js";

const props = defineProps<{ readonly value: string; readonly disabled?: boolean }>();
const accordion = useFamily(ACCORDION, "JokiAccordionItem", "JokiAccordion");
provideFamily(ACCORDION_ITEM, true);
const open = computed(() => accordion.isOpen(props.value));
const listeners = {
  "onUpdate:open": (next: boolean) => {
    accordion.setOpen(props.value, next);
  },
};
</script>

<template>
  <JokiCollapsible
    :name="accordion.name"
    :open="open"
    :disabled="props.disabled || accordion.disabled || (open && accordion.locked)"
    v-bind="listeners"
  >
    <slot :open="open" />
  </JokiCollapsible>
</template>

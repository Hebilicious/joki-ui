<script setup lang="ts">
import { computed } from "vue";
import JokiCollapsible from "../collapsible/JokiCollapsible.vue";
import { useFamily } from "../shared/context.js";
import { ACCORDION } from "./accordion-context.js";

const props = defineProps<{ readonly value: string; readonly disabled?: boolean }>();
const accordion = useFamily(ACCORDION, "JokiAccordionItem", "JokiAccordion");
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

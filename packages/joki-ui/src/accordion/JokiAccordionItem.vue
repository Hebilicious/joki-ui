<script setup lang="ts">
import { computed } from "vue";
import JokiCollapsible from "../collapsible/JokiCollapsible.vue";
import { useFamily } from "../shared/context.js";
import { ACCORDION } from "./accordion-context.js";

const props = defineProps<{ readonly value: string; readonly disabled?: boolean }>();
const accordion = useFamily(ACCORDION, "JokiAccordionItem", "JokiAccordion");
const open = computed(() => accordion.isOpen(props.value));
</script>

<template>
  <JokiCollapsible
    :name="accordion.name"
    :open="open"
    :disabled="props.disabled || accordion.disabled || (open && accordion.locked)"
    @update:open="accordion.setOpen(props.value, $event)"
  >
    <slot :open="open" />
  </JokiCollapsible>
</template>

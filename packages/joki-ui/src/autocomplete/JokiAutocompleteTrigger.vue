<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteTrigger", "JokiAutocomplete");
const element = useTemplateRef<HTMLElement>("trigger");

onMounted(() => {
  autocomplete.elements.triggerEl.value = element.value;
});

onBeforeUnmount(() => {
  autocomplete.elements.triggerEl.value = null;
});
</script>

<template>
  <component
    :is="props.as"
    ref="trigger"
    :type="props.as === 'button' ? 'button' : undefined"
    v-bind="autocomplete.triggerBindings()"
  >
    <slot :open="autocomplete.isOpen()" />
  </component>
</template>

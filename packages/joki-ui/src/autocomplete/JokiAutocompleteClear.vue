<script setup lang="ts">
import { computed, onBeforeUnmount, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteClear", "JokiAutocomplete");
const element = useTemplateRef<HTMLElement>("clear");

const shown = computed(
  () => autocomplete.hasClearableContent() && !autocomplete.disabled() && !autocomplete.readonly(),
);

watch(
  element,
  (el) => {
    autocomplete.elements.clear.value = el;
  },
  { flush: "post" },
);

onBeforeUnmount(() => {
  autocomplete.elements.clear.value = null;
});
</script>

<template>
  <component
    :is="props.as"
    v-if="shown"
    ref="clear"
    :type="props.as === 'button' ? 'button' : undefined"
    v-bind="autocomplete.clearBindings()"
  >
    <slot />
  </component>
</template>

<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

const props = withDefaults(defineProps<{ readonly index: number; readonly as?: string }>(), { as: "button" });
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteItem", "JokiAutocomplete");
</script>

<template>
  <component
    :is="props.as"
    :type="props.as === 'button' ? 'button' : undefined"
    v-bind="autocomplete.itemBindings(props.index)"
  >
    <slot />
  </component>
</template>

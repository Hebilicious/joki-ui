<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteList", "JokiAutocomplete");
</script>

<template>
  <component :is="props.as" v-bind="autocomplete.listBindings()">
    <slot />
  </component>
</template>

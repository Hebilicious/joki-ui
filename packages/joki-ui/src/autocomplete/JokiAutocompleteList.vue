<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteList", "JokiAutocomplete");
</script>

<template>
  <component :is="props.as" v-bind="autocomplete.listBindings()">
    <slot />
  </component>
</template>

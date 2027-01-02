<script setup lang="ts">
import { useId } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { AUTOCOMPLETE, AUTOCOMPLETE_GROUP } from "./autocomplete-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
useFamily(AUTOCOMPLETE, "JokiAutocompleteGroup", "JokiAutocomplete");
const group = provideFamily(AUTOCOMPLETE_GROUP, { labelId: `joki-autocomplete-group-${useId()}` });
</script>

<template>
  <component :is="props.as" role="group" :aria-labelledby="group.labelId">
    <slot />
  </component>
</template>

<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { AUTOCOMPLETE_GROUP } from "./autocomplete-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const group = useFamily(AUTOCOMPLETE_GROUP, "JokiAutocompleteGroupLabel", "JokiAutocompleteGroup");
</script>

<template>
  <component :is="props.as" :id="group.labelId">
    <slot />
  </component>
</template>

<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly index: number;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "div" },
);
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteItem", "JokiAutocomplete");
</script>

<template>
  <component
    :is="props.as"
    :type="isTag(props.as, 'button') ? 'button' : undefined"
    v-bind="autocomplete.itemBindings(props.index)"
  >
    <slot />
  </component>
</template>

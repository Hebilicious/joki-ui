<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { AutocompleteStatus } from "./autocomplete-context.js";

defineSlots<{
  default?: (props: {
      status: AutocompleteStatus;
      loading: boolean;
      failed: boolean;
      query: string;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteEmpty", "JokiAutocomplete");

const defaultMessage = computed(() => {
  const current = autocomplete.status();
  if (current === "loading") return "Loading";
  if (current === "error") return "Failed to load";
  return "No results";
});
</script>

<template>
  <component :is="props.as" v-if="autocomplete.count() === 0" :data-status="autocomplete.status()">
    <slot
      :status="autocomplete.status()"
      :loading="autocomplete.status() === 'loading'"
      :failed="autocomplete.status() === 'error'"
      :query="autocomplete.query()"
    >
      {{ defaultMessage }}
    </slot>
  </component>
</template>

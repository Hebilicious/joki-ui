<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { AutocompleteStatus } from "./autocomplete-context.js";

defineSlots<{
  default?: (props: {
      status: AutocompleteStatus;
      count: number;
      loading: boolean;
      failed: boolean;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteStatus", "JokiAutocomplete");

const defaultMessage = computed(() => {
  const current = autocomplete.status();
  if (current === "loading") return "Loading";
  if (current === "error") return "Failed to load";
  const count = autocomplete.count();
  return count === 1 ? "1 result" : `${count} results`;
});
</script>

<template>
  <component
    :is="props.as"
    role="status"
    aria-live="polite"
    aria-atomic="true"
    :data-status="autocomplete.status()"
  >
    <slot
      :status="autocomplete.status()"
      :count="autocomplete.count()"
      :loading="autocomplete.status() === 'loading'"
      :failed="autocomplete.status() === 'error'"
    >
      {{ defaultMessage }}
    </slot>
  </component>
</template>

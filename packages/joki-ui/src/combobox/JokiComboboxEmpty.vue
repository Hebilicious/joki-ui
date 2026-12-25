<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { COMBOBOX } from "./combobox-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const combobox = useFamily(COMBOBOX, "JokiComboboxEmpty", "JokiCombobox");

const defaultMessage = computed(() => {
  const current = combobox.status();
  if (current === "loading") return "Loading";
  if (current === "error") return "Failed to load";
  return "No results";
});
</script>

<template>
  <component
    :is="props.as"
    v-if="combobox.count() === 0"
    role="status"
    aria-live="polite"
    aria-atomic="true"
    :data-status="combobox.status()"
  >
    <slot
      :status="combobox.status()"
      :loading="combobox.status() === 'loading'"
      :failed="combobox.status() === 'error'"
      :query="combobox.query()"
    >
      {{ defaultMessage }}
    </slot>
  </component>
</template>

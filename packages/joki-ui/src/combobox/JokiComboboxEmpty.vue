<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { COMBOBOX } from "./combobox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { ComboboxStatus } from "./combobox-context.js";

defineSlots<{
  default?: (props: {
      status: ComboboxStatus;
      loading: boolean;
      failed: boolean;
      query: string;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const combobox = useFamily(COMBOBOX, "JokiComboboxEmpty", "JokiCombobox");

const defaultMessage = computed(() => {
  const current = combobox.status();
  if (current === "loading") return "Loading";
  if (current === "error") return "Failed to load";
  return "No results";
});
</script>

<template>
  <component :is="props.as" v-if="combobox.count() === 0" :data-status="combobox.status()">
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

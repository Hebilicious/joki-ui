<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { COMBOBOX } from "./combobox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { ComboboxStatus } from "./combobox-context.js";

defineSlots<{
  default?: (props: {
      status: ComboboxStatus;
      count: number;
      loading: boolean;
      failed: boolean;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const combobox = useFamily(COMBOBOX, "JokiComboboxStatus", "JokiCombobox");

const defaultMessage = computed(() => {
  const current = combobox.status();
  if (current === "loading") return "Loading";
  if (current === "error") return "Failed to load";
  const count = combobox.count();
  return count === 1 ? "1 result" : `${count} results`;
});
</script>

<template>
  <component
    :is="props.as"
    role="status"
    aria-live="polite"
    aria-atomic="true"
    :data-status="combobox.status()"
  >
    <slot
      :status="combobox.status()"
      :count="combobox.count()"
      :loading="combobox.status() === 'loading'"
      :failed="combobox.status() === 'error'"
    >
      {{ defaultMessage }}
    </slot>
  </component>
</template>

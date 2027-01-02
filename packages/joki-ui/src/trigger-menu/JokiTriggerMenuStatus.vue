<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { TRIGGER_MENU } from "./trigger-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { TriggerMenuAsyncStatus } from "./trigger-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
      loading: boolean;
      status: TriggerMenuAsyncStatus;
      count: number;
      query: string;
      trigger: string | null;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const menu = useFamily(TRIGGER_MENU, "JokiTriggerMenuStatus", "JokiTriggerMenu");

const message = computed(() => {
  if (!menu.isOpen()) return "";
  if (menu.isLoading()) return "Loading";
  const count = menu.count();
  if (count === 0) return "No matches";
  return `${count} ${count === 1 ? "suggestion" : "suggestions"}`;
});
</script>

<template>
  <component :is="props.as" role="status" aria-live="polite" aria-atomic="true">
    <slot
      :open="menu.isOpen()"
      :loading="menu.isLoading()"
      :status="menu.status()"
      :count="menu.count()"
      :query="menu.query()"
      :trigger="menu.trigger()"
    >
      {{ message }}
    </slot>
  </component>
</template>

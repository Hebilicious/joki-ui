<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      count: number;
      page: string | null;
      pages: readonly string[];
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const command = useFamily(COMMAND, "JokiCommandStatus", "JokiCommand");

const summary = computed(() => {
  const count = command.count();
  const page = command.page();
  const results = count === 1 ? "1 result" : `${count} results`;
  return page === null ? results : `${page}: ${results}`;
});
</script>

<template>
  <component :is="props.as" role="status" aria-live="polite" aria-atomic="true">
    <slot :count="command.count()" :page="command.page()" :pages="command.pages()">{{ summary }}</slot>
  </component>
</template>

<script setup lang="ts">
import { watchEffect } from "vue";
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";

const props = withDefaults(
  defineProps<{ readonly index: number; readonly page?: string | undefined; readonly as?: string }>(),
  { page: undefined, as: "div" },
);
const command = useFamily(COMMAND, "JokiCommandItem", "JokiCommand");

watchEffect((onCleanup) => {
  if (props.page === undefined) return;
  const unregister = command.registerItemPage(props.index, props.page);
  onCleanup(unregister);
});
</script>

<template>
  <component :is="props.as" v-bind="command.item(props.index)">
    <slot />
  </component>
</template>

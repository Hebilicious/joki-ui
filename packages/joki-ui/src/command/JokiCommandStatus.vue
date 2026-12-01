<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";

// A polite live region: it stays in the page, and screen readers say its text each time the count changes.
const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const command = useFamily(COMMAND, "JokiCommandStatus", "JokiCommand");
</script>

<template>
  <component :is="props.as" role="status" aria-live="polite" aria-atomic="true">
    <slot :count="command.count()">{{ command.count() === 1 ? "1 result" : `${command.count()} results` }}</slot>
  </component>
</template>

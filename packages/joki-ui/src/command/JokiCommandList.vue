<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const command = useFamily(COMMAND, "JokiCommandList", "JokiCommand");
</script>

<template>
  <component :is="props.as" v-bind="command.list">
    <slot />
  </component>
</template>

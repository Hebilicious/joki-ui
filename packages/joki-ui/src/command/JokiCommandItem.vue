<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";

const props = withDefaults(defineProps<{ readonly index: number; readonly as?: string }>(), { as: "div" });
const command = useFamily(COMMAND, "JokiCommandItem", "JokiCommand");
</script>

<template>
  <component :is="props.as" v-bind="command.item(props.index)">
    <slot />
  </component>
</template>

<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const command = useFamily(COMMAND, "JokiCommandEmpty", "JokiCommand");
</script>

<template>
  <component :is="props.as" v-if="command.count() === 0">
    <slot />
  </component>
</template>

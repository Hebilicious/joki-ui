<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMMAND_GROUP } from "./command-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const group = useFamily(COMMAND_GROUP, "JokiCommandGroupLabel", "JokiCommandGroup");
</script>

<template>
  <component :is="props.as" :id="group.labelId">
    <slot />
  </component>
</template>

<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMMAND_GROUP } from "./command-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const group = useFamily(COMMAND_GROUP, "JokiCommandGroupLabel", "JokiCommandGroup");
</script>

<template>
  <component :is="props.as" :id="group.labelId">
    <slot />
  </component>
</template>

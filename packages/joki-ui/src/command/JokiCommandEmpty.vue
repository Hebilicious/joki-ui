<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const command = useFamily(COMMAND, "JokiCommandEmpty", "JokiCommand");
</script>

<template>
  <component :is="props.as" v-if="command.count() === 0">
    <slot />
  </component>
</template>

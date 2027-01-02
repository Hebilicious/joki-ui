<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

const props = withDefaults(defineProps<{ readonly index: number; readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const command = useFamily(COMMAND, "JokiCommandItem", "JokiCommand");
</script>

<template>
  <component :is="props.as" v-bind="command.item(props.index)">
    <slot />
  </component>
</template>

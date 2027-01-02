<script setup lang="ts">
import { useId } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { COMMAND, COMMAND_GROUP } from "./command-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
useFamily(COMMAND, "JokiCommandGroup", "JokiCommand");
const group = provideFamily(COMMAND_GROUP, { labelId: `joki-command-group-${useId()}` });
</script>

<template>
  <component :is="props.as" role="group" :aria-labelledby="group.labelId">
    <slot />
  </component>
</template>

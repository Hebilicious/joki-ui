<script setup lang="ts">
import { SELECT } from "./select-context.js";
import { useFamily } from "../shared/context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const select = useFamily(SELECT, "JokiSelectList", "JokiSelect");
</script>

<template>
  <component :is="props.as" v-bind="select.list">
    <slot />
  </component>
</template>

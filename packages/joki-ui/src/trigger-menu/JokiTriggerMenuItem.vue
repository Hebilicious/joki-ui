<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { TRIGGER_MENU } from "./trigger-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly index: number; readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const menu = useFamily(TRIGGER_MENU, "JokiTriggerMenuItem", "JokiTriggerMenu");
</script>

<template>
  <component :is="props.as" v-bind="menu.itemBindings(props.index)">
    <slot />
  </component>
</template>

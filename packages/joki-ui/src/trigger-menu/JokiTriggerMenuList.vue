<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { TRIGGER_MENU } from "./trigger-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const menu = useFamily(TRIGGER_MENU, "JokiTriggerMenuList", "JokiTriggerMenu");
const unregister = menu.registerList();
onBeforeUnmount(unregister);
</script>

<template>
  <component :is="props.as" v-bind="menu.listBindings()">
    <slot />
  </component>
</template>

<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { TRIGGER_MENU } from "./trigger-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      query: string;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const menu = useFamily(TRIGGER_MENU, "JokiTriggerMenuEmpty", "JokiTriggerMenu");
const unregister = menu.registerEmpty();
onBeforeUnmount(unregister);
</script>

<template>
  <component
    :is="props.as"
    v-if="menu.isEmpty()"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    <slot :query="menu.query()">No matches</slot>
  </component>
</template>

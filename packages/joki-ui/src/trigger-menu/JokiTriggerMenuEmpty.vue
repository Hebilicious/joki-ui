<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { TRIGGER_MENU } from "./trigger-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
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
    data-empty=""
  >
    <slot :query="menu.query()">No matches</slot>
  </component>
</template>

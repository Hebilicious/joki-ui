<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { NAVIGATION_MENU } from "./navigation-menu-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "ul" });
const menu = useFamily(NAVIGATION_MENU, "JokiNavigationMenuList", "JokiNavigationMenu");

const listRef = useTemplateRef<HTMLElement>("list");
watch(
  listRef,
  (el) => {
    menu.listEl.value = el;
  },
  { immediate: true, flush: "sync" },
);
onBeforeUnmount(() => {
  menu.listEl.value = null;
});
</script>

<template>
  <component
    :is="props.as"
    ref="list"
    :data-orientation="menu.orientation.value"
    :data-state="menu.open.value ? 'open' : 'closed'"
    @keydown="menu.onListKeydown"
  >
    <slot :open="menu.open.value" :orientation="menu.orientation.value" />
  </component>
</template>

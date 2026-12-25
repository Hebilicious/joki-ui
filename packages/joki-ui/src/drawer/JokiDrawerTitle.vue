<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { DIALOG } from "../dialog/dialog-context.js";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "h2" });
useFamily(DRAWER, "JokiDrawerTitle", "JokiDrawer");
const dialog = useFamily(DIALOG, "JokiDrawerTitle", "JokiDialog");
dialog.hasTitle.value = true;
onBeforeUnmount(() => {
  dialog.hasTitle.value = false;
});
</script>

<template>
  <component :is="props.as" :id="dialog.titleId">
    <slot />
  </component>
</template>

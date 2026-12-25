<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { DIALOG } from "../dialog/dialog-context.js";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "p" });
useFamily(DRAWER, "JokiDrawerDescription", "JokiDrawer");
const dialog = useFamily(DIALOG, "JokiDrawerDescription", "JokiDialog");
dialog.hasDescription.value = true;
onBeforeUnmount(() => {
  dialog.hasDescription.value = false;
});
</script>

<template>
  <component :is="props.as" :id="dialog.descriptionId">
    <slot />
  </component>
</template>

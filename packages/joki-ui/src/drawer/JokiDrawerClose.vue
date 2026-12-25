<script setup lang="ts">
import { DIALOG } from "../dialog/dialog-context.js";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
useFamily(DRAWER, "JokiDrawerClose", "JokiDrawer");
const dialog = useFamily(DIALOG, "JokiDrawerClose", "JokiDialog");
</script>

<template>
  <component :is="props.as" :type="props.as === 'button' ? 'button' : undefined" @click="dialog.open.value = false">
    <slot />
  </component>
</template>

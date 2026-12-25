<script setup lang="ts">
import JokiDialogTitle from "../dialog/JokiDialogTitle.vue";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "h2" });
useFamily(DRAWER, "JokiDrawerTitle", "JokiDrawer");
</script>

<template>
  <JokiDialogTitle :as="props.as">
    <slot />
  </JokiDialogTitle>
</template>

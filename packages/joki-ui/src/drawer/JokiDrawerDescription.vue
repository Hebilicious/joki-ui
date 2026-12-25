<script setup lang="ts">
import JokiDialogDescription from "../dialog/JokiDialogDescription.vue";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "p" });
useFamily(DRAWER, "JokiDrawerDescription", "JokiDrawer");
</script>

<template>
  <JokiDialogDescription :as="props.as">
    <slot />
  </JokiDialogDescription>
</template>

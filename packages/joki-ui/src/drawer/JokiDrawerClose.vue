<script setup lang="ts">
import JokiDialogClose from "../dialog/JokiDialogClose.vue";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
useFamily(DRAWER, "JokiDrawerClose", "JokiDrawer");
</script>

<template>
  <JokiDialogClose :as="props.as">
    <slot />
  </JokiDialogClose>
</template>

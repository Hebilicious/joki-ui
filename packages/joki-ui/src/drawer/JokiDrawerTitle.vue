<script setup lang="ts">
import JokiDialogTitle from "../dialog/JokiDialogTitle.vue";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "h2" });
useFamily(DRAWER, "JokiDrawerTitle", "JokiDrawer");
</script>

<template>
  <JokiDialogTitle :as="props.as">
    <slot />
  </JokiDialogTitle>
</template>

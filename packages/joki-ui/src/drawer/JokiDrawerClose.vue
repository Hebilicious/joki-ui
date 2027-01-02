<script setup lang="ts">
import JokiDialogClose from "../dialog/JokiDialogClose.vue";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
useFamily(DRAWER, "JokiDrawerClose", "JokiDrawer");
</script>

<template>
  <JokiDialogClose :as="props.as">
    <slot />
  </JokiDialogClose>
</template>

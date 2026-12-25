<script setup lang="ts">
import { shallowRef, useId } from "vue";
import { provideFamily } from "../shared/context.js";
import { TOAST_ITEM } from "./toast-context.js";
import type { ToastItem } from "./toaster.js";

const props = defineProps<{ readonly item: ToastItem }>();
const uid = useId();

provideFamily(TOAST_ITEM, {
  item: () => props.item,
  toast: () => props.item.toast,
  titleId: `joki-toast-title-${uid}`,
  descriptionId: `joki-toast-description-${uid}`,
  hasTitle: shallowRef(false),
  hasDescription: shallowRef(false),
});
</script>

<template>
  <slot />
</template>

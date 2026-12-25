<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const dialog = useFamily(ALERT_DIALOG, "JokiAlertDialogClose", "JokiAlertDialog");
const element = useTemplateRef<HTMLElement>("close");

watch(
  element,
  (next, prev) => {
    if (prev instanceof HTMLElement) dialog.closeElements.delete(prev);
    if (next instanceof HTMLElement) dialog.closeElements.add(next);
  },
  { flush: "sync" },
);

onBeforeUnmount(() => {
  if (element.value instanceof HTMLElement) dialog.closeElements.delete(element.value);
});
</script>

<template>
  <component
    :is="props.as"
    ref="close"
    :type="props.as === 'button' ? 'button' : undefined"
    @click="dialog.open.value = false"
  >
    <slot />
  </component>
</template>

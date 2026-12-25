<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "h2" });
const dialog = useFamily(ALERT_DIALOG, "JokiAlertDialogTitle", "JokiAlertDialog");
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

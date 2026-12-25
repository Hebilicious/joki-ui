<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const dialog = useFamily(ALERT_DIALOG, "JokiAlertDialogClose", "JokiAlertDialog");
</script>

<template>
  <component
    :is="props.as"
    :type="props.as === 'button' ? 'button' : undefined"
    :data-joki-close="dialog.elements.panelId"
    @click="dialog.open.value = false"
  >
    <slot />
  </component>
</template>

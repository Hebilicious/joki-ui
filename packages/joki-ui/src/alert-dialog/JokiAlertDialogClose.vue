<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const dialog = useFamily(ALERT_DIALOG, "JokiAlertDialogClose", "JokiAlertDialog");
const listeners = {
  onClick: () => {
    dialog.open.value = false;
  },
};
</script>

<template>
  <component
    :is="props.as"
    :type="props.as === 'button' ? 'button' : undefined"
    :data-joki-close="dialog.elements.panelId"
    v-bind="listeners"
  >
    <slot />
  </component>
</template>

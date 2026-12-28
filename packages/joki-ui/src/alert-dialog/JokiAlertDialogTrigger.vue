<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const dialog = useFamily(ALERT_DIALOG, "JokiAlertDialogTrigger", "JokiAlertDialog");

const listeners = {
  onClick: () => {
    dialog.open.value = true;
  },
};

defineExpose({ focus: () => dialog.elements.trigger()?.focus() });
</script>

<template>
  <component
    :is="props.as"
    :id="dialog.elements.triggerId"
    :type="props.as === 'button' ? 'button' : undefined"
    aria-haspopup="dialog"
    :aria-expanded="dialog.open.value"
    :aria-controls="dialog.elements.panelId"
    :data-state="dialog.open.value ? 'open' : 'closed'"
    v-bind="listeners"
  >
    <slot :open="dialog.open.value" />
  </component>
</template>

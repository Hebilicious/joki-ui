<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { DIALOG } from "./dialog-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const dialog = useFamily(DIALOG, "JokiDialogTrigger", "JokiDialog");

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
    @click="dialog.open.value = true"
  >
    <slot :open="dialog.open.value" />
  </component>
</template>

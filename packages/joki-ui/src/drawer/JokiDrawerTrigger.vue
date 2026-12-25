<script setup lang="ts">
import { DIALOG } from "../dialog/dialog-context.js";
import { useFamily } from "../shared/context.js";
import { DRAWER } from "./drawer-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const drawer = useFamily(DRAWER, "JokiDrawerTrigger", "JokiDrawer");
const dialog = useFamily(DIALOG, "JokiDrawerTrigger", "JokiDialog");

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
    :data-side="drawer.side()"
    @click="dialog.open.value = true"
  >
    <slot :open="dialog.open.value" />
  </component>
</template>

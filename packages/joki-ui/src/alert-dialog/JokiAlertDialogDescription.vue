<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "p" });
const dialog = useFamily(ALERT_DIALOG, "JokiAlertDialogDescription", "JokiAlertDialog");
dialog.hasDescription.value = true;
onBeforeUnmount(() => {
  dialog.hasDescription.value = false;
});
</script>

<template>
  <component :is="props.as" :id="dialog.descriptionId">
    <slot />
  </component>
</template>

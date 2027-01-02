<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "h2" });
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

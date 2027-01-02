<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { DIALOG } from "./dialog-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "p" });
const dialog = useFamily(DIALOG, "JokiDialogDescription", "JokiDialog");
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

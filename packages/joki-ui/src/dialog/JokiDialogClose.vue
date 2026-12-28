<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { DIALOG } from "./dialog-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const dialog = useFamily(DIALOG, "JokiDialogClose", "JokiDialog");
const listeners = {
  onClick: () => {
    dialog.open.value = false;
  },
};
</script>

<template>
  <component :is="props.as" :type="props.as === 'button' ? 'button' : undefined" v-bind="listeners">
    <slot />
  </component>
</template>

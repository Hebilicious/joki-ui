<script setup lang="ts">
import { provideFamily } from "../shared/context.js";
import { createDialogFamily, DIALOG } from "./dialog-context.js";

const open = defineModel<boolean>("open", { default: false });
const props = withDefaults(defineProps<{ readonly dismissible?: boolean }>(), { dismissible: true });

provideFamily(DIALOG, createDialogFamily({ open, dismissible: () => props.dismissible }));
</script>

<template>
  <slot :open="open" />
</template>

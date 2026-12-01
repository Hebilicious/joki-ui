<script setup lang="ts">
import { shallowRef } from "vue";
import { partElements, provideFamily } from "../shared/context.js";
import { DIALOG } from "./dialog-context.js";

const open = defineModel<boolean>("open", { default: false });
const props = withDefaults(defineProps<{ readonly dismissible?: boolean }>(), { dismissible: true });

const elements = partElements();
provideFamily(DIALOG, {
  elements,
  open,
  dismissible: () => props.dismissible,
  titleId: `${elements.panelId}-title`,
  descriptionId: `${elements.panelId}-description`,
  hasTitle: shallowRef(false),
  hasDescription: shallowRef(false),
});
</script>

<template>
  <slot :open="open" />
</template>

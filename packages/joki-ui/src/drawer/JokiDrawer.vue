<script setup lang="ts">
import JokiDialog from "../dialog/JokiDialog.vue";
import { provideFamily } from "../shared/context.js";
import { DRAWER, type JokiDrawerSide } from "./drawer-context.js";

const open = defineModel<boolean>("open", { default: false });
const props = withDefaults(
  defineProps<{
    readonly side?: JokiDrawerSide;
    readonly dismissible?: boolean;
  }>(),
  { side: "bottom", dismissible: true },
);

provideFamily(DRAWER, {
  open,
  side: () => props.side,
  dismissible: () => props.dismissible,
});
</script>

<template>
  <JokiDialog v-model:open="open" :dismissible="props.dismissible">
    <slot :open="open" />
  </JokiDialog>
</template>

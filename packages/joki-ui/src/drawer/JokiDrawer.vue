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

const listeners = {
  "onUpdate:open": (next: boolean) => {
    open.value = next;
  },
};
</script>

<template>
  <JokiDialog :open="open" :dismissible="props.dismissible" v-bind="listeners">
    <slot :open="open" />
  </JokiDialog>
</template>

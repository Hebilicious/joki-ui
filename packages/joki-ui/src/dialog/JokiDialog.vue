<script setup lang="ts">
import { provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { createDialogFamily, DIALOG } from "./dialog-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly open?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly dismissible?: boolean | undefined;
  }>(),
  { open: undefined, defaultOpen: false, dismissible: true },
);
const emit = defineEmits<{
  "update:open": [open: boolean];
  openChange: [open: boolean, details: CancelableChangeDetails];
}>();

const open = useControllable<boolean>({
  value: () => props.open,
  defaultValue: () => props.defaultOpen,
  onBeforeChange: (next, details) => emit("openChange", next, details),
  onUpdate: (next) => emit("update:open", next),
});

provideFamily(DIALOG, createDialogFamily({ open: open.model, dismissible: () => props.dismissible }));
</script>

<template>
  <slot :open="open.value.value" />
</template>

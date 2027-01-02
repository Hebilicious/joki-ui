<script setup lang="ts">
import { provideFamily } from "../shared/context.js";
import { useControllable } from "../shared/controllable.js";
import { createDialogFamily, DIALOG } from "./dialog-context.js";

const props = withDefaults(
  defineProps<{
    readonly open?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly dismissible?: boolean | undefined;
  }>(),
  { open: undefined, defaultOpen: false, dismissible: true },
);
const emit = defineEmits<{ "update:open": [open: boolean] }>();

const open = useControllable<boolean>({
  value: () => props.open,
  defaultValue: () => props.defaultOpen,
  onUpdate: (next) => emit("update:open", next),
});

provideFamily(DIALOG, createDialogFamily({ open: open.model, dismissible: () => props.dismissible }));
</script>

<template>
  <slot :open="open.value.value" />
</template>

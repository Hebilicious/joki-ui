<script setup lang="ts">
/* Always-modal alert dialog built on JokiDialog: role="alertdialog", aria-modal="true", never closes on outside press,
   and moves initial focus to the first tabbable Close part (the least destructive action).

   The behaviour follows ui-sdk's Alert Dialog (https://github.com/vercel-labs/ui,
   packages/core/src/components/dialog/alert-dialog.ts and dialog-api.ts:263-275, commit c4d98a8), adapted to the native
   <dialog>. ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */
import { createDialogFamily } from "../dialog/dialog-context.js";
import { provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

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

provideFamily(ALERT_DIALOG, createDialogFamily({ open: open.model, dismissible: () => props.dismissible }));
</script>

<template>
  <slot :open="open.value.value" />
</template>

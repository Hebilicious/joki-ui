<script setup lang="ts">
/* Always-modal alert dialog built on JokiDialog: role="alertdialog", aria-modal="true", never closes on outside press,
   and moves initial focus to the first tabbable Close part (the least destructive action).

   The behaviour follows ui-sdk's Alert Dialog (https://github.com/vercel-labs/ui,
   packages/core/src/components/dialog/alert-dialog.ts and dialog-api.ts:263-275, commit c4d98a8), adapted to the native
   <dialog>. ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */
import { createDialogFamily } from "../dialog/dialog-context.js";
import { provideFamily } from "../shared/context.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

const open = defineModel<boolean>("open", { default: false });
const props = withDefaults(defineProps<{ readonly dismissible?: boolean }>(), { dismissible: true });

const closeElements = new Set<HTMLElement>();
provideFamily(
  ALERT_DIALOG,
  createDialogFamily({
    open,
    dismissible: () => props.dismissible,
    closeOnOutsidePress: () => false,
    closeElements,
    preferredFocus: (stops) =>
      stops.find((element) => closeElements.has(element) && element.getAttribute("aria-disabled") !== "true"),
  }),
);
</script>

<template>
  <slot :open="open" />
</template>

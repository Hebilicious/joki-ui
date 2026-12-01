<script setup lang="ts">
import { onMounted, shallowRef, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { DIALOG } from "./dialog-context.js";
import { useJokiDialog } from "./use-joki-dialog.js";

const family = useFamily(DIALOG, "JokiDialogContent", "JokiDialog");
const element = useTemplateRef<HTMLDialogElement>("dialog");
const { listeners } = useJokiDialog({
  open: family.open,
  dialog: element,
  trigger: family.elements.trigger,
  dismissible: family.dismissible,
});

// The Title and the Description are set up after the dialog's attributes are rendered, on the server too, so the
// references appear once the page is hydrated; the server HTML and the first client render then agree.
const mounted = shallowRef(false);
onMounted(() => {
  mounted.value = true;
});
</script>

<template>
  <dialog
    ref="dialog"
    :id="family.elements.panelId"
    tabindex="-1"
    :aria-labelledby="mounted && family.hasTitle.value ? family.titleId : undefined"
    :aria-describedby="mounted && family.hasDescription.value ? family.descriptionId : undefined"
    :data-state="family.open.value ? 'open' : 'closed'"
    @cancel="listeners.onCancel"
    @toggle="listeners.onToggle"
    @close="listeners.onClose"
    @keydown="listeners.onKeydown"
    @pointerdown="listeners.onPointerdown"
    @click="listeners.onClick"
  >
    <slot :open="family.open.value" />
  </dialog>
</template>

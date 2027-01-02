<script setup lang="ts">
import { onMounted, shallowRef, useAttrs, useTemplateRef } from "vue";
import { useJokiDialog } from "../dialog/use-joki-dialog.js";
import { adoptPanelId, useFamily } from "../shared/context.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

const props = withDefaults(
  defineProps<{
    readonly hasTitle?: boolean;
    readonly hasDescription?: boolean;
  }>(),
  { hasTitle: false, hasDescription: false },
);
const family = useFamily(ALERT_DIALOG, "JokiAlertDialogContent", "JokiAlertDialog");
adoptPanelId(family.elements, useAttrs());
const element = useTemplateRef<HTMLDialogElement>("dialog");
const { listeners } = useJokiDialog({
  open: family.open,
  dialog: element,
  trigger: family.elements.trigger,
  dismissible: family.dismissible,
  closeOnOutsidePress: false,
  preferredFocus: (stops) =>
    stops.find(
      (stop) =>
        stop.getAttribute("data-joki-close") === family.elements.panelId &&
        stop.getAttribute("aria-disabled") !== "true",
    ),
});

const mounted = shallowRef(false);
onMounted(() => {
  mounted.value = true;
});
const reference = (said: boolean, present: boolean, id: string) => ((mounted.value ? present : said) ? id : undefined);
</script>

<template>
  <dialog
    ref="dialog"
    :id="family.elements.panelId"
    role="alertdialog"
    aria-modal="true"
    tabindex="-1"
    :aria-labelledby="reference(props.hasTitle, family.hasTitle.value, family.titleId)"
    :aria-describedby="reference(props.hasDescription, family.hasDescription.value, family.descriptionId)"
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

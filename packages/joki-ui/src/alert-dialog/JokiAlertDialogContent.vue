<script setup lang="ts">
import { computed, onMounted, shallowRef, useAttrs, useTemplateRef } from "vue";
import { useJokiDialog } from "../dialog/use-joki-dialog.js";
import { adoptPanelId, useFamily } from "../shared/context.js";
import { usePresence } from "../shared/presence.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly hasTitle?: boolean | undefined;
    readonly hasDescription?: boolean | undefined;
  }>(),
  { hasTitle: false, hasDescription: false },
);
const family = useFamily(ALERT_DIALOG, "JokiAlertDialogContent", "JokiAlertDialog");
adoptPanelId(family.elements, useAttrs());
const element = useTemplateRef<HTMLDialogElement>("dialog");

const presence = usePresence({
  open: family.open,
  element,
});

const modalOpen = computed({
  get: () => presence.present.value,
  set: (value: boolean) => {
    family.open.value = value;
  },
});

const { listeners } = useJokiDialog({
  open: modalOpen,
  reconcileOpen: () => family.open.value,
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
    :data-state="presence.state.value"
    :inert="presence.status.value === 'closing' || undefined"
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

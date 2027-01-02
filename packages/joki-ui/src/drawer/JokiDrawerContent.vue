<script setup lang="ts">
import { computed, onMounted, shallowRef, useAttrs, useTemplateRef } from "vue";
import { DIALOG } from "../dialog/dialog-context.js";
import { useJokiDialog } from "../dialog/use-joki-dialog.js";
import { adoptPanelId, useFamily } from "../shared/context.js";
import { usePresence } from "../shared/presence.js";
import { DRAWER } from "./drawer-context.js";
import { useJokiDrawer } from "./use-joki-drawer.js";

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

const drawer = useFamily(DRAWER, "JokiDrawerContent", "JokiDrawer");
const dialogFamily = useFamily(DIALOG, "JokiDrawerContent", "JokiDialog");
adoptPanelId(dialogFamily.elements, useAttrs());
const element = useTemplateRef<HTMLDialogElement>("dialog");

const gesture = useJokiDrawer({
  open: dialogFamily.open,
  dialog: element,
  side: drawer.side,
  dismissible: drawer.dismissible,
});

const presence = usePresence({
  open: dialogFamily.open,
  element,
  onExitComplete: gesture.onExitComplete,
});

const modalOpen = computed({
  get: () => presence.present.value,
  set: (value: boolean) => {
    dialogFamily.open.value = value;
  },
});

const { listeners } = useJokiDialog({
  open: modalOpen,
  reconcileOpen: () => dialogFamily.open.value,
  dialog: element,
  trigger: dialogFamily.elements.trigger,
  dismissible: dialogFamily.dismissible,
});

const mounted = shallowRef(false);
onMounted(() => {
  mounted.value = true;
});

const reference = (said: boolean, present: boolean, id: string) => ((mounted.value ? present : said) ? id : undefined);

function onPointerdown(event: PointerEvent) {
  listeners.onPointerdown(event);
  gesture.onPointerdown(event);
}
</script>

<template>
  <dialog
    ref="dialog"
    :id="dialogFamily.elements.panelId"
    tabindex="-1"
    :aria-labelledby="reference(props.hasTitle, dialogFamily.hasTitle.value, dialogFamily.titleId)"
    :aria-describedby="reference(props.hasDescription, dialogFamily.hasDescription.value, dialogFamily.descriptionId)"
    :data-state="presence.state.value"
    :inert="presence.status.value === 'closing' || undefined"
    :data-side="drawer.side()"
    :data-dragging="gesture.dragging.value ? '' : undefined"
    :style="{ '--joki-drawer-progress': gesture.progress.value }"
    @cancel="listeners.onCancel"
    @toggle="listeners.onToggle"
    @close="listeners.onClose"
    @keydown="listeners.onKeydown"
    @pointerdown="onPointerdown"
    @click="listeners.onClick"
  >
    <slot :open="dialogFamily.open.value" />
  </dialog>
</template>

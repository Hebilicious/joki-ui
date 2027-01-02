<script setup lang="ts">
import { computed, onMounted, shallowRef, useAttrs, useTemplateRef } from "vue";
import { adoptPanelId, useFamily } from "../shared/context.js";
import { usePresence } from "../shared/presence.js";
import { DIALOG } from "./dialog-context.js";
import { useJokiDialog } from "./use-joki-dialog.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    /** Whether a JokiDialogTitle is inside, so the server HTML can name the dialog. */
    readonly hasTitle?: boolean | undefined;
    /** Whether a JokiDialogDescription is inside, so the server HTML can describe the dialog. */
    readonly hasDescription?: boolean | undefined;
  }>(),
  { hasTitle: false, hasDescription: false },
);
const family = useFamily(DIALOG, "JokiDialogContent", "JokiDialog");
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
});

// The Title and the Description are set up after the dialog's attributes are rendered, on the server too. Until the
// dialog mounts, `hasTitle` and `hasDescription` say whether they are inside, the same on the server and in the first
// client render; from then on, the parts that are set up decide.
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

<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const [element, vEl] = usePolymorphicElement();
const dialog = useFamily(ALERT_DIALOG, "JokiAlertDialogTrigger", "JokiAlertDialog");

const bindings = computed(() =>
  buildActionBindings({
    as: props.as,
    element: element.value,
    attrs,
    extra: {
      id: dialog.elements.triggerId,
      "aria-haspopup": "dialog",
      "aria-expanded": dialog.open.value,
      "aria-controls": dialog.elements.panelId,
      "data-state": dialog.open.value ? "open" : "closed",
    },
    onPress: () => {
      dialog.open.value = true;
    },
  }),
);

defineExpose({ focus: () => dialog.elements.trigger()?.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :open="dialog.open.value" />
  </component>
</template>

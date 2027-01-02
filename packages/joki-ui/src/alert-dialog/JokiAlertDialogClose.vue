<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, type PolymorphicAs } from "../shared/polymorphic.js";
import { ALERT_DIALOG } from "./alert-dialog-context.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const dialog = useFamily(ALERT_DIALOG, "JokiAlertDialogClose", "JokiAlertDialog");

const bindings = computed(() =>
  buildActionBindings({
    as: props.as,
    attrs,
    extra: {
      "data-joki-close": dialog.elements.panelId,
    },
    onPress: () => {
      dialog.open.value = false;
    },
  }),
);
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot />
  </component>
</template>

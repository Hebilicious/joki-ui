<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { DIALOG } from "./dialog-context.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const [element, vEl] = usePolymorphicElement();
const dialog = useFamily(DIALOG, "JokiDialogClose", "JokiDialog");

const bindings = computed(() =>
  buildActionBindings({
    as: props.as,
    element: element.value,
    attrs,
    onPress: () => {
      dialog.open.value = false;
    },
  }),
);
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot />
  </component>
</template>

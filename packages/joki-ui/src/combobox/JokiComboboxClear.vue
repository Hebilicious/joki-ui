<script setup lang="ts">
import { computed, onBeforeUnmount, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { COMBOBOX } from "./combobox-context.js";

const props = withDefaults(defineProps<{ readonly as?: string; readonly keepMounted?: boolean }>(), {
  as: "button",
  keepMounted: false,
});
const combobox = useFamily(COMBOBOX, "JokiComboboxClear", "JokiCombobox");
const element = useTemplateRef<HTMLElement>("clear");

const shown = computed(
  () => props.keepMounted || (combobox.hasClearableContent() && !combobox.disabled() && !combobox.readonly()),
);

watch(
  element,
  (el) => {
    combobox.elements.clear.value = el;
  },
  { flush: "post" },
);

onBeforeUnmount(() => {
  combobox.elements.clear.value = null;
});
</script>

<template>
  <component
    :is="props.as"
    v-if="shown"
    ref="clear"
    :type="props.as === 'button' ? 'button' : undefined"
    v-bind="combobox.clearBindings()"
  >
    <slot />
  </component>
</template>

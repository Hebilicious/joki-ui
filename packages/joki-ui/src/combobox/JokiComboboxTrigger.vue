<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { COMBOBOX } from "./combobox-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const combobox = useFamily(COMBOBOX, "JokiComboboxTrigger", "JokiCombobox");
const element = useTemplateRef<HTMLElement>("trigger");

onMounted(() => {
  combobox.elements.triggerEl.value = element.value;
});

onBeforeUnmount(() => {
  combobox.elements.triggerEl.value = null;
});
</script>

<template>
  <component
    :is="props.as"
    ref="trigger"
    :type="props.as === 'button' ? 'button' : undefined"
    v-bind="combobox.triggerBindings()"
  >
    <slot :open="combobox.isOpen()" />
  </component>
</template>

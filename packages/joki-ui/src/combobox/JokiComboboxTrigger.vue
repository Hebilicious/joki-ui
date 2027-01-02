<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { COMBOBOX } from "./combobox-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const combobox = useFamily(COMBOBOX, "JokiComboboxTrigger", "JokiCombobox");
const [element, vEl] = usePolymorphicElement();

const bindings = computed(() => {
  const { onClick, ...rest } = combobox.triggerBindings();
  return buildActionBindings({
    as: props.as,
    element: element.value,
    disabled: combobox.disabled(),
    tabindex: -1,
    attrs,
    extra: rest,
    onPress: onClick,
  });
});

onMounted(() => {
  combobox.elements.triggerEl.value = element.value;
});

onBeforeUnmount(() => {
  combobox.elements.triggerEl.value = null;
});

defineExpose({ focus: () => element.value?.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :open="combobox.isOpen()" />
  </component>
</template>

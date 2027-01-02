<script setup lang="ts">
import { computed, onBeforeUnmount, useAttrs, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { COMBOBOX } from "./combobox-context.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const combobox = useFamily(COMBOBOX, "JokiComboboxClear", "JokiCombobox");
const [element, vEl] = usePolymorphicElement();

const shown = computed(() => combobox.hasClearableContent() && !combobox.disabled());

const bindings = computed(() => {
  const { onClick, ...rest } = combobox.clearBindings();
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
  <component :is="props.as" v-if="shown" v-el v-bind="bindings">
    <slot />
  </component>
</template>

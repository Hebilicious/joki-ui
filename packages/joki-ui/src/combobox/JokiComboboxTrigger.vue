<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, resolveElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { COMBOBOX } from "./combobox-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const combobox = useFamily(COMBOBOX, "JokiComboboxTrigger", "JokiCombobox");
const element = useTemplateRef<unknown>("trigger");

const bindings = computed(() => {
  const { onClick, ...rest } = combobox.triggerBindings();
  return buildActionBindings({
    as: props.as,
    disabled: combobox.disabled(),
    tabindex: -1,
    attrs,
    extra: rest,
    onPress: onClick,
  });
});

onMounted(() => {
  combobox.elements.triggerEl.value = resolveElement(element.value);
});

onBeforeUnmount(() => {
  combobox.elements.triggerEl.value = null;
});
</script>

<template>
  <component :is="props.as" ref="trigger" v-bind="bindings">
    <slot :open="combobox.isOpen()" />
  </component>
</template>

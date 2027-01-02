<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, resolveElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteTrigger", "JokiAutocomplete");
const element = useTemplateRef<unknown>("trigger");

const bindings = computed(() => {
  const { onClick, ...rest } = autocomplete.triggerBindings();
  return buildActionBindings({
    as: props.as,
    disabled: autocomplete.disabled(),
    tabindex: -1,
    attrs,
    extra: rest,
    onPress: onClick,
  });
});

onMounted(() => {
  autocomplete.elements.triggerEl.value = resolveElement(element.value);
});

onBeforeUnmount(() => {
  autocomplete.elements.triggerEl.value = null;
});
</script>

<template>
  <component :is="props.as" ref="trigger" v-bind="bindings">
    <slot :open="autocomplete.isOpen()" />
  </component>
</template>

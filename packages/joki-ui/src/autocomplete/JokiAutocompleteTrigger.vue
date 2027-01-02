<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, focusElement, resolveElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteTrigger", "JokiAutocomplete");
const element = useTemplateRef<unknown>("trigger");
const fallbackId = `joki-autocomplete-trigger-${useId()}`;
const resolvedId = computed(() => (typeof attrs.id === "string" && attrs.id.length > 0 ? attrs.id : fallbackId));

function resolveTriggerEl(): HTMLElement | null {
  return (
    resolveElement(element.value) ??
    (typeof document !== "undefined" ? document.getElementById(resolvedId.value) : null)
  );
}

const bindings = computed(() => {
  const { onClick, ...rest } = autocomplete.triggerBindings();
  return buildActionBindings({
    as: props.as,
    disabled: autocomplete.disabled(),
    tabindex: -1,
    attrs,
    extra: { id: resolvedId.value, ...rest },
    onPress: onClick,
  });
});

onMounted(() => {
  autocomplete.elements.triggerEl.value = resolveTriggerEl();
});

onBeforeUnmount(() => {
  autocomplete.elements.triggerEl.value = null;
});

defineExpose({ focus: () => focusElement(resolveTriggerEl() ?? element.value) });
</script>

<template>
  <component :is="props.as" ref="trigger" v-bind="bindings">
    <slot :open="autocomplete.isOpen()" />
  </component>
</template>

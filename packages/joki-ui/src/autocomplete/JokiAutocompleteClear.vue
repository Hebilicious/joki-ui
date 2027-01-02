<script setup lang="ts">
import { computed, onBeforeUnmount, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, resolveElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteClear", "JokiAutocomplete");
const element = useTemplateRef<unknown>("clear");

const shown = computed(
  () => autocomplete.hasClearableContent() && !autocomplete.disabled() && !autocomplete.readonly(),
);

const bindings = computed(() => {
  const { onClick, ...rest } = autocomplete.clearBindings();
  return buildActionBindings({
    as: props.as,
    disabled: autocomplete.disabled() || autocomplete.readonly(),
    tabindex: -1,
    attrs,
    extra: rest,
    onPress: onClick,
  });
});

watch(
  element,
  (el) => {
    autocomplete.elements.clear.value = resolveElement(el);
  },
  { flush: "post" },
);

onBeforeUnmount(() => {
  autocomplete.elements.clear.value = null;
});
</script>

<template>
  <component :is="props.as" v-if="shown" ref="clear" v-bind="bindings">
    <slot />
  </component>
</template>

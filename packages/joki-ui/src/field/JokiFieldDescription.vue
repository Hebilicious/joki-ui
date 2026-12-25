<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef } from "vue";
import { FIELD_DESCRIBED } from "./field-context.js";
import { registerElementId } from "./field-dom.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "p" });
const attrs = useAttrs();
const described = inject(FIELD_DESCRIBED, null);
const fallbackId = `joki-field-desc-${useId()}`;
const element = useTemplateRef<HTMLElement>("description");

const id = computed(() => {
  if (typeof attrs.id === "string" && attrs.id.length > 0) return attrs.id;
  return described !== null ? fallbackId : undefined;
});
const dataAttrs = computed(() => described?.dataAttrs() ?? {});

if (described !== null) {
  let unregister: (() => void) | undefined;
  onMounted(() => {
    if (element.value !== null) {
      unregister = registerElementId(element.value, (registeredId) => described.registerDescription(registeredId));
    }
  });
  onBeforeUnmount(() => {
    unregister?.();
  });
}
</script>

<template>
  <component :is="props.as" ref="description" :id="id" v-bind="dataAttrs">
    <slot />
  </component>
</template>

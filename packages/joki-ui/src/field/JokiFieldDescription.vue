<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef, watch } from "vue";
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
  let registeredId: string | undefined;
  const syncId = (next: string | undefined) => {
    if (next === registeredId) return;
    unregister?.();
    unregister = next ? described.registerDescription(next) : undefined;
    registeredId = next;
  };
  syncId(id.value);
  watch(id, syncId);
  let stopObserver: (() => void) | undefined;
  onMounted(() => {
    if (element.value !== null) {
      stopObserver = registerElementId(element.value, (domId) => {
        syncId(domId);
        return () => {};
      });
    }
  });
  onBeforeUnmount(() => {
    stopObserver?.();
    unregister?.();
  });
}
</script>

<template>
  <component :is="props.as" ref="description" :id="id" v-bind="dataAttrs">
    <slot />
  </component>
</template>

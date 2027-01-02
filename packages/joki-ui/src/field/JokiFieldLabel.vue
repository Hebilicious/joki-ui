<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef, watch } from "vue";
import { FIELD } from "./field-context.js";
import { pressesInside, registerElementId, unfocusableControl } from "./field-dom.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "label" });
const attrs = useAttrs();
const field = inject(FIELD, null);
const fallbackId = `joki-field-label-${useId()}`;
const element = useTemplateRef<HTMLElement>("label");

const id = computed(() => {
  if (typeof attrs.id === "string" && attrs.id.length > 0) return attrs.id;
  return field !== null ? fallbackId : undefined;
});
const htmlFor = computed(() => {
  if (field === null || props.as !== "label") return undefined;
  return field.labelFor();
});
const bindings = computed(() => ({
  ...field?.dataAttrs(),
  onClick,
}));

function onClick(event: MouseEvent): void {
  if (field === null) return;
  const el = element.value;
  const label = el instanceof HTMLLabelElement ? el : undefined;
  if (label?.control && (!unfocusableControl(label) || pressesInside(event, label, label.control))) return;
  if (el !== null && pressesInside(event, el, field.control())) return;
  field.activate(event);
}

if (field !== null) {
  let unregister: (() => void) | undefined;
  let registeredId: string | undefined;
  const syncId = (next: string | undefined) => {
    if (next === registeredId) return;
    unregister?.();
    unregister = next ? field.registerId("labels", next) : undefined;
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
  <component :is="props.as" ref="label" :id="id" :for="htmlFor" v-bind="bindings">
    <slot />
  </component>
</template>

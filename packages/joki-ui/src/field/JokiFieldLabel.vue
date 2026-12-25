<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef } from "vue";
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
const dataAttrs = computed(() => field?.dataAttrs() ?? {});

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
  onMounted(() => {
    if (element.value !== null) {
      unregister = registerElementId(element.value, (registeredId) => field.registerId("labels", registeredId));
    }
  });
  onBeforeUnmount(() => {
    unregister?.();
  });
}
</script>

<template>
  <component :is="props.as" ref="label" :id="id" :for="htmlFor" v-bind="dataAttrs" @click="onClick">
    <slot />
  </component>
</template>

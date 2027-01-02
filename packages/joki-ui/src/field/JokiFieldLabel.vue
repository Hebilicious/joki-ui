<script setup lang="ts">
import { computed, inject, useAttrs, useId, useTemplateRef } from "vue";
import { bindFieldPartId, FIELD } from "./field-context.js";
import { pressesInside, unfocusableControl } from "./field-dom.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "label" });
const attrs = useAttrs();
const field = inject(FIELD, null);
const fallbackId = `joki-field-label-${useId()}`;
const element = useTemplateRef<HTMLElement>("label");

const id = computed(() => {
  if (typeof attrs.id === "string" && attrs.id.length > 0) return attrs.id;
  return field !== null ? fallbackId : undefined;
});
const htmlFor = computed(() => {
  if (field === null || !isTag(props.as, "label")) return undefined;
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
  bindFieldPartId(id, element, (registeredId) => field.registerId("labels", registeredId));
}
</script>

<template>
  <component :is="props.as" ref="label" :id="id" :for="htmlFor" v-bind="bindings">
    <slot />
  </component>
</template>

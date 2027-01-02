<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { FIELD_SET, IN_FIELD_LEGEND } from "./field-context.js";
import { registerElementId } from "./field-dom.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "legend" });
const attrs = useAttrs();
const fieldSet = useFamily(FIELD_SET, "JokiFieldLegend", "JokiFieldSet");
provide(IN_FIELD_LEGEND, true);
const fallbackId = `joki-field-legend-${useId()}`;
const element = useTemplateRef<HTMLElement>("legend");

const id = computed(() => (typeof attrs.id === "string" && attrs.id.length > 0 ? attrs.id : fallbackId));
const dataAttrs = computed(() => fieldSet.dataAttrs());

let unregister: (() => void) | undefined;
onMounted(() => {
  if (element.value !== null) {
    unregister = registerElementId(element.value, (registeredId) => fieldSet.registerLegend(registeredId));
  }
});
onBeforeUnmount(() => {
  unregister?.();
});
</script>

<template>
  <component :is="props.as" ref="legend" :id="id" v-bind="dataAttrs">
    <slot />
  </component>
</template>

<script setup lang="ts">
import { computed, inject, useAttrs, useId, useTemplateRef } from "vue";
import { bindFieldPartId, FIELD_DESCRIBED } from "./field-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "p" });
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
  bindFieldPartId(id, element, (registeredId) => described.registerDescription(registeredId));
}
</script>

<template>
  <component :is="props.as" ref="description" :id="id" v-bind="dataAttrs">
    <slot />
  </component>
</template>

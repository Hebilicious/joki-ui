<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFieldControl } from "./field-context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "input" });
const attrs = useAttrs();
const element = useTemplateRef<HTMLElement>("control");
const field = useFieldControl();

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const isBooleanAttrTrue = (value: unknown): boolean => value === "" || value === true || value === "true";

const bindings = computed(() => {
  if (field === null) return attrs;
  const fieldAttrs = field.attrs({
    id: asString(attrs.id),
    name: asString(attrs.name),
    disabled: isBooleanAttrTrue(attrs.disabled) ? true : undefined,
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: asString(attrs["aria-describedby"]),
  });
  const merged: Record<string, unknown> = { ...fieldAttrs, ...attrs, id: fieldAttrs.id };
  if (fieldAttrs.name !== undefined) merged.name = fieldAttrs.name;
  if (fieldAttrs.disabled !== undefined) merged.disabled = fieldAttrs.disabled;
  if (fieldAttrs["aria-describedby"] !== undefined) merged["aria-describedby"] = fieldAttrs["aria-describedby"];
  return merged;
});

if (field !== null) {
  onMounted(() => {
    field.register(element.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
  watch(
    () => attrs.value,
    () => {
      field.checkValidity();
    },
    { flush: "post" },
  );
}
</script>

<template>
  <input v-if="isTag(props.as, 'input')" ref="control" v-bind="bindings" />
  <component :is="props.as" v-else ref="control" v-bind="bindings">
    <slot />
  </component>
</template>

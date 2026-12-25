<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { SELECT } from "./select-context.js";
import { useFamily } from "../shared/context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const attrs = useAttrs();
const select = useFamily(SELECT, "JokiSelectTrigger", "JokiSelect");
const field = useFieldControl();
const element = useTemplateRef<HTMLElement>("trigger");

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const bindings = computed(() => {
  const base = {
    type: props.as === "button" ? "button" : undefined,
    ...select.trigger,
  };
  if (field === null) return mergeProps(base, attrs);
  const {
    disabled: _disabled,
    name: _name,
    id: _id,
    "data-disabled": fieldDisabled,
    ...restField
  } = field.attrs({
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: asString(attrs["aria-describedby"]),
  });
  const merged = mergeProps(restField, base, attrs);
  if (fieldDisabled !== undefined) merged["data-disabled"] = fieldDisabled;
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

if (field !== null) {
  onMounted(() => {
    field.register(element.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
}

defineExpose({ focus: () => element.value?.focus() ?? select.elements.trigger()?.focus() });
</script>

<template>
  <component :is="props.as" ref="trigger" v-bind="bindings">
    <slot :open="select.isOpen()" />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { useFamily } from "../shared/context.js";
import { NUMBER_INPUT } from "./number-input-context.js";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const numberInput = useFamily(NUMBER_INPUT, "JokiNumberInputControl", "JokiNumberInput");
const field = useFieldControl();
const element = useTemplateRef<HTMLInputElement>("input");

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

watch(
  () => asString(attrs.id),
  (id) => {
    numberInput.syncControlId(id);
  },
  { immediate: true, flush: "sync" },
);

const bindings = computed(() => {
  const base = numberInput.inputAttrs.value;
  if (field === null) return mergeProps(base, attrs);

  const {
    disabled: _fieldDisabledProp,
    name: _fieldName,
    id: fieldId,
    "data-disabled": fieldDisabled,
    "data-required": fieldRequired,
    ...restField
  } = field.attrs({
    id: asString(attrs.id),
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: asString(attrs["aria-describedby"]),
  });
  const merged = mergeProps(restField, base, attrs);
  merged.id = asString(attrs.id) ?? fieldId;
  if (fieldDisabled !== undefined) merged["data-disabled"] = fieldDisabled;
  if (fieldRequired !== undefined) merged["data-required"] = fieldRequired;
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

onMounted(() => {
  numberInput.registerInput(element.value);
  field?.register(element.value);
});

onBeforeUnmount(() => {
  numberInput.registerInput(null);
  field?.register(null);
});

defineExpose({ focus: () => element.value?.focus() });
</script>

<template>
  <input ref="input" v-bind="bindings" />
</template>

<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { useFamily } from "../shared/context.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteInput", "JokiAutocomplete");
const field = useFieldControl();
const element = useTemplateRef<HTMLInputElement>("input");

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const bindings = computed(() => {
  const base = autocomplete.inputBindings();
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
  autocomplete.elements.input.value = element.value;
  field?.register(element.value);
});

onBeforeUnmount(() => {
  autocomplete.elements.input.value = null;
  field?.register(null);
});

defineExpose({ focus: () => element.value?.focus() });
</script>

<template>
  <input ref="input" v-bind="bindings" />
</template>

<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import type { InputModelModifiers, InputValueChangeDetails } from "./input-context.js";
import { useJokiInput } from "./use-joki-input.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly modelModifiers?: InputModelModifiers | undefined;
    /** Initial value when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    readonly name?: string | undefined;
    readonly id?: string | undefined;
  }>(),
  {
    modelValue: undefined,
    modelModifiers: undefined,
    defaultValue: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    id: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
  valueChange: [value: string, details: InputValueChangeDetails];
}>();

const attrs = useAttrs();
const element = useTemplateRef<HTMLInputElement>("control");

const input = useJokiInput({
  element,
  modelValue: () => props.modelValue,
  modelModifiers: () => props.modelModifiers,
  defaultValue: () => props.defaultValue,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  id: () => props.id,
  attrs,
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onValueChange: (value, details) => emit("valueChange", value, details),
});

defineExpose({
  focus: () => input.focus(),
  clear: () => input.clear(),
  setValue: (value: string) => input.setValue(value),
  getValue: () => input.getValue(),
});
</script>

<template>
  <input ref="control" v-bind="input.bindings.value" />
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import {
  FILE_INPUT,
  type FileInputChange,
  type FileInputController,
  type FileInputRejectDetails,
  type FileInputValueChangeDetails,
} from "./file-input-context.js";
import type { FileRejection, FileValidator } from "./file-rules.js";
import { useJokiFileInput } from "./use-joki-file-input.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: readonly File[];
      disabled: boolean;
      required: boolean;
      dragging: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly modelValue?: readonly File[] | undefined;
    readonly defaultValue?: readonly File[] | undefined;
    readonly accept?: string | readonly string[] | undefined;
    readonly multiple?: boolean | undefined;
    readonly directory?: boolean | undefined;
    readonly maxFiles?: number | undefined;
    readonly maxSize?: number | undefined;
    readonly minSize?: number | undefined;
    readonly validate?: FileValidator | undefined;
    readonly capture?: boolean | "user" | "environment" | undefined;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly required?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly announcement?: ((change: FileInputChange) => string | null | undefined) | undefined;
    readonly controller?: FileInputController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    accept: undefined,
    multiple: false,
    directory: false,
    maxFiles: undefined,
    maxSize: undefined,
    minSize: undefined,
    validate: undefined,
    capture: undefined,
    name: undefined,
    form: undefined,
    required: false,
    disabled: false,
    announcement: undefined,
    controller: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: File[]];
  valueChange: [value: File[], details: FileInputValueChangeDetails];
  reject: [rejected: FileRejection[], details: FileInputRejectDetails];
}>();

const attrs = useAttrs();
const field = useFieldControl();
const input = useTemplateRef<HTMLInputElement>("input");

const fileInput = useJokiFileInput({
  input,
  field,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  accept: () => props.accept,
  multiple: () => props.multiple,
  directory: () => props.directory,
  maxFiles: () => props.maxFiles,
  maxSize: () => props.maxSize,
  minSize: () => props.minSize,
  validate: () => props.validate,
  capture: () => props.capture,
  name: () => props.name,
  form: () => props.form,
  required: () => props.required,
  disabled: () => props.disabled,
  announcement: () => props.announcement,
  controller: () => props.controller,
  onUpdateModelValue: (next) => emit("update:modelValue", next),
  onValueChange: (next, details) => emit("valueChange", next, details),
  onReject: (rejected, details) => emit("reject", rejected, details),
});

const rootProps = computed(() => mergeProps(fileInput.rootAttrs.value, attrs));

provideFamily(FILE_INPUT, fileInput.context);

defineExpose({
  getValue: fileInput.getValue,
  setValue: fileInput.setValue,
  addFiles: fileInput.addFiles,
  removeFile: fileInput.removeFile,
  clear: fileInput.clear,
  open: fileInput.open,
  focus: fileInput.focus,
  isDragging: fileInput.isDragging,
});
</script>

<template>
  <component :is="props.as" v-bind="rootProps">
    <slot
      :value="fileInput.value.value"
      :disabled="fileInput.disabled.value"
      :required="fileInput.required.value"
      :dragging="fileInput.dragging.value"
    />
    <input ref="input" v-bind="fileInput.inputAttrs.value" />
  </component>
</template>

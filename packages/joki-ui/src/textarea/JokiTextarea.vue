<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import type { InputModelModifiers } from "../input/input-context.js";
import type { CancelableChangeDetails } from "../shared/controllable.js";
import { useJokiTextarea, type TextareaSubmitDetails, type TextareaSubmitOn } from "./use-joki-textarea.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly modelModifiers?: InputModelModifiers | undefined;
    /** Initial text when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: string | undefined;
    /** Grows and shrinks with its text up to CSS `max-height`, then scrolls. */
    readonly autoResize?: boolean | undefined;
    /** Keyboard shortcut that submits: `"none"`, `"enter"` (`Shift+Enter` adds a newline), or `"mod+enter"`. */
    readonly submitOn?: TextareaSubmitOn | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    /** Form field name. Falls back to an enclosing `JokiField`'s `name`. */
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    /** Called on the submit shortcut instead of calling `form.requestSubmit()`. Binds to `@submit`. */
    readonly onSubmit?: ((value: string, details: TextareaSubmitDetails) => void) | undefined;
  }>(),
  {
    modelValue: undefined,
    modelModifiers: undefined,
    defaultValue: undefined,
    autoResize: false,
    submitOn: "none",
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    onSubmit: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
  valueChange: [value: string, details: CancelableChangeDetails];
}>();
const attrs = useAttrs();
const element = useTemplateRef<HTMLTextAreaElement>("control");

const textarea = useJokiTextarea({
  element,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  autoResize: () => props.autoResize,
  submitOn: () => props.submitOn,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  form: () => props.form,
  modelModifiers: () => props.modelModifiers,
  onBeforeChange: (value, details) => emit("valueChange", value, details),
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onSubmit: () => props.onSubmit,
});

const bindings = computed(() => {
  const field = textarea.fieldAttrs(attrs);
  if (field === null) return mergeProps(textarea.attrs.value, attrs);
  const merged = mergeProps({ ...field }, textarea.attrs.value, attrs);
  merged.id = field.id;
  if (field.name !== undefined) merged.name = field.name;
  if (field.disabled !== undefined) merged.disabled = field.disabled;
  if (field["aria-describedby"] !== undefined) merged["aria-describedby"] = field["aria-describedby"];
  return merged;
});

defineExpose({ focus: () => textarea.focus() });
</script>

<template>
  <textarea ref="control" v-bind="bindings">{{ textarea.initialText }}</textarea>
</template>

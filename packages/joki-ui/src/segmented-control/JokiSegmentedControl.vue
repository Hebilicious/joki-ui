<script setup lang="ts">
import { mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import type { SegmentedControlOrientation } from "./indicator-layout.js";
import { SEGMENTED_CONTROL } from "./segmented-control-context.js";
import { useJokiSegmentedControl } from "./use-joki-segmented-control.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled value bound through `v-model`, or `null` when nothing is checked. */
    readonly modelValue?: string | null | undefined;
    /** Initial value when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: string | null | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    /** Whether arrow keys wrap from the last item to the first. */
    readonly loop?: boolean;
    readonly orientation?: SegmentedControlOrientation;
    readonly as?: string;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    loop: true,
    orientation: "horizontal",
    as: "div",
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string | null] }>();
const attrs = useAttrs();

const root = useTemplateRef<HTMLElement>("root");
const control = useJokiSegmentedControl({
  root,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  onChange: (next) => emit("update:modelValue", next),
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  form: () => props.form,
  loop: () => props.loop,
  orientation: () => props.orientation,
});
provideFamily(SEGMENTED_CONTROL, control);
defineExpose({ focus: () => control.focus() });
</script>

<template>
  <component :is="props.as" ref="root" v-bind="mergeProps(control.root, attrs)">
    <slot :value="control.value()" :orientation="props.orientation" :disabled="control.disabled()" />
  </component>
</template>

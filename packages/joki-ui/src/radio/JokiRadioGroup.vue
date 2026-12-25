<script setup lang="ts">
import { useId, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { RADIO_GROUP } from "./radio-context.js";
import { useJokiRadioGroup } from "./use-joki-radio-group.js";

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
    /** Whether arrow keys wrap from the last radio to the first. */
    readonly loop?: boolean;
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
    as: "div",
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string | null] }>();

const root = useTemplateRef<HTMLElement>("root");
const group = useJokiRadioGroup({
  id: `joki-radio-${useId()}`,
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
});
provideFamily(RADIO_GROUP, group);
defineExpose({ focus: () => group.focus() });
</script>

<template>
  <component :is="props.as" ref="root" v-bind="group.root">
    <slot :value="group.value()" />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { SWITCH } from "./switch-context.js";
import { useJokiSwitch } from "./use-joki-switch.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Whether the switch is on. Pass with `v-model` to control it. */
    readonly modelValue?: boolean | undefined;
    /** Whether the switch starts on when uncontrolled. A form reset returns to it. */
    readonly defaultChecked?: boolean | undefined;
    /** Disables the switch like a native control: it cannot be focused or toggled, and is not submitted. */
    readonly disabled?: boolean;
    /** Keeps the switch focusable and submitted, while ignoring user toggles. */
    readonly readonly?: boolean;
    /** Blocks form submission until the switch is checked. */
    readonly required?: boolean;
    /** The form field name submitted when checked. */
    readonly name?: string | undefined;
    /** The value submitted when checked. */
    readonly value?: string;
    /** The id of a form to associate with when rendered outside that form. */
    readonly form?: string | undefined;
    /** The element to render for the switch control. */
    readonly as?: string;
  }>(),
  {
    modelValue: undefined,
    defaultChecked: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    value: "on",
    form: undefined,
    as: "button",
  },
);
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();
const attrs = useAttrs();

const control = useTemplateRef<HTMLElement>("control");
const input = useTemplateRef<HTMLInputElement>("input");

const sw = useJokiSwitch({
  modelValue: () => props.modelValue,
  defaultChecked: () => props.defaultChecked,
  onUpdate: (value) => emit("update:modelValue", value),
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  value: () => props.value,
  form: () => props.form,
  as: () => props.as,
  control,
  input,
});

const rootProps = computed(() => mergeProps(sw.root.value, attrs));

provideFamily(SWITCH, {
  checked: sw.checked,
  state: sw.state,
  disabled: sw.disabled,
  readonly: sw.readonly,
  required: sw.required,
  thumb: sw.thumb,
});

defineExpose({ focus: () => sw.focus() });
</script>

<template>
  <component :is="props.as" ref="control" v-bind="rootProps">
    <slot :checked="sw.checked.value" :disabled="sw.disabled.value" :readonly="sw.readonly.value" />
  </component>
  <input ref="input" v-bind="sw.input.value" />
</template>

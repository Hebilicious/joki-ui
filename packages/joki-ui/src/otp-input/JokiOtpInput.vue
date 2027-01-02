<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import {
  OTP_INPUT,
  type OtpInputCompleteDetails,
  type OtpInputController,
  type OtpInputMode,
  type OtpInputState,
  type OtpInputTextAlign,
  type OtpInputValueChangeDetails,
} from "./otp-input-context.js";
import type { OtpInputPattern } from "./otp-input-model.js";
import { useJokiOtpInput } from "./use-joki-otp-input.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: OtpInputState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly length?: number | undefined;
    readonly pattern?: OtpInputPattern | undefined;
    readonly inputmode?: OtpInputMode | undefined;
    readonly textAlign?: OtpInputTextAlign | undefined;
    readonly mask?: boolean | string | undefined;
    readonly autocomplete?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly controller?: OtpInputController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    length: 6,
    pattern: "digits",
    inputmode: undefined,
    textAlign: "start",
    mask: false,
    autocomplete: "one-time-code",
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    controller: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
  valueChange: [value: string, details: OtpInputValueChangeDetails];
  complete: [value: string, details: OtpInputCompleteDetails];
}>();

const attrs = useAttrs();
const [root, vEl] = usePolymorphicElement();
const control = useTemplateRef<HTMLInputElement>("control");

const otp = useJokiOtpInput({
  root,
  control,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  length: () => props.length,
  pattern: () => props.pattern,
  inputMode: () => props.inputmode,
  textAlign: () => props.textAlign,
  mask: () => props.mask,
  autoComplete: () => props.autocomplete,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  form: () => props.form,
  controller: () => props.controller,
  attrs,
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onValueChange: (value, details) => emit("valueChange", value, details),
  onComplete: (value, details) => emit("complete", value, details),
});

provideFamily(OTP_INPUT, otp.family);

defineExpose({
  getValue: otp.getValue,
  setValue: otp.setValue,
  clear: otp.clear,
  focus: otp.focus,
});
</script>

<template>
  <component :is="props.as" v-el v-bind="otp.rootBindings.value">
    <slot
      :value="otp.state.value.value"
      :slots="otp.state.value.slots"
      :focused="otp.state.value.focused"
      :complete="otp.state.value.complete"
      :disabled="otp.state.value.disabled"
      :readonly="otp.state.value.readonly"
      :required="otp.state.value.required"
    />
    <input ref="control" v-bind="otp.inputBindings.value" />
  </component>
</template>

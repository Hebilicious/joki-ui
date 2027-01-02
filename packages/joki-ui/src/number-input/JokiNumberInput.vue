<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import {
  NUMBER_INPUT,
  type NumberInputValueChangeDetails,
  type NumberInputValueCommitDetails,
} from "./number-input-context.js";
import { useJokiNumberInput } from "./use-joki-number-input.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: number | null;
      disabled: boolean;
      readonly: boolean;
      required: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled numeric value bound through `v-model`, or `null` when empty. */
    readonly modelValue?: number | null | undefined;
    /** Initial value when uncontrolled. Form reset restores this value. */
    readonly defaultValue?: number | null | undefined;
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly step?: number | undefined;
    /** Large step interval for Shift+Arrow, Shift+Button, Shift+Wheel, PageUp, and PageDown. */
    readonly largeStep?: number | undefined;
    /** Fine step interval for Alt+Arrow, Alt+Button, and Alt+Wheel. */
    readonly smallStep?: number | undefined;
    /** `Intl.NumberFormat` options for displaying and parsing the value. */
    readonly format?: Intl.NumberFormatOptions | undefined;
    /** BCP 47 locale tag for formatting and parsing. Defaults to the page's `[lang]` or browser locale after mount. */
    readonly locale?: string | undefined;
    /** Enables stepping with the mouse wheel while the input is focused. */
    readonly wheel?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    /** Form field name submitted with the unformatted numeric value. */
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    min: undefined,
    max: undefined,
    step: undefined,
    largeStep: undefined,
    smallStep: undefined,
    format: undefined,
    locale: undefined,
    wheel: false,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: number | null];
  valueChange: [value: number | null, details: NumberInputValueChangeDetails];
  valueCommit: [value: number | null, details: NumberInputValueCommitDetails];
}>();

const attrs = useAttrs();
const field = useFieldControl();
const [root, vEl] = usePolymorphicElement();
const hiddenInput = useTemplateRef<HTMLInputElement>("hiddenInput");

const numberInput = useJokiNumberInput({
  root,
  hiddenInput,
  field,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  min: () => props.min,
  max: () => props.max,
  step: () => props.step,
  largeStep: () => props.largeStep,
  smallStep: () => props.smallStep,
  format: () => props.format,
  locale: () => props.locale,
  wheel: () => props.wheel,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  form: () => props.form,
  onUpdateModelValue: (next) => emit("update:modelValue", next),
  onValueChange: (next, details) => emit("valueChange", next, details),
  onValueCommit: (next, details) => emit("valueCommit", next, details),
});

const rootProps = computed(() => mergeProps(numberInput.rootAttrs.value, attrs));

provideFamily(NUMBER_INPUT, numberInput.context);

defineExpose({
  focus: numberInput.focus,
});
</script>

<template>
  <component :is="props.as" v-el v-bind="rootProps">
    <slot
      :value="numberInput.value.value"
      :disabled="numberInput.disabled.value"
      :readonly="numberInput.readonly.value"
      :required="numberInput.required.value"
    />
    <input ref="hiddenInput" v-bind="numberInput.hiddenInputAttrs.value" />
  </component>
</template>

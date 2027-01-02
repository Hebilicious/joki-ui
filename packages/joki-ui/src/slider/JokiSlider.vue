<script setup lang="ts" generic="Value extends SliderValueInput = number">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { GaugeFormat } from "../shared/gauge.js";
import {
  SLIDER,
  type SliderOrientation,
  type SliderShape,
  type SliderValueChangeDetails,
  type SliderValueCommitDetails,
  type SliderValueInput,
  type SliderValueLabelDetails,
} from "./slider-context.js";
import { useJokiSlider } from "./use-joki-slider.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: SliderShape<Value>;
      disabled: boolean;
      readonly: boolean;
      required: boolean;
      dragging: boolean;
      orientation: SliderOrientation;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled value: a number for one thumb, or an array with one number per thumb. */
    readonly modelValue?: Value | undefined;
    /** Initial value when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: Value | undefined;
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly step?: number | undefined;
    readonly largeStep?: number | undefined;
    readonly minStepsBetweenThumbs?: number | undefined;
    readonly orientation?: SliderOrientation | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly format?: GaugeFormat | undefined;
    readonly locale?: string | undefined;
    readonly getValueLabel?: ((value: number, details: SliderValueLabelDetails) => string) | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    min: 0,
    max: 100,
    step: 1,
    largeStep: undefined,
    minStepsBetweenThumbs: 0,
    orientation: "horizontal",
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    format: undefined,
    locale: undefined,
    getValueLabel: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: SliderShape<Value>];
  valueChange: [value: SliderShape<Value>, details: SliderValueChangeDetails];
  valueCommit: [value: SliderShape<Value>, details: SliderValueCommitDetails];
}>();

const attrs = useAttrs();
const [root, vEl] = usePolymorphicElement();
const hiddenInput = useTemplateRef<HTMLInputElement>("hiddenInput");
const field = useFieldControl();

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const slider = useJokiSlider({
  id: `joki-slider-${useId()}`,
  root,
  hiddenInput,
  field,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  onUpdate: (next) => emit("update:modelValue", next as SliderShape<Value>),
  onValueChange: (next, details) => emit("valueChange", next as SliderShape<Value>, details),
  onValueCommit: (next, details) => emit("valueCommit", next as SliderShape<Value>, details),
  min: () => props.min,
  max: () => props.max,
  step: () => props.step,
  largeStep: () => props.largeStep,
  minStepsBetweenThumbs: () => props.minStepsBetweenThumbs,
  orientation: () => props.orientation,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  form: () => props.form,
  format: () => props.format,
  locale: () => props.locale,
  getValueLabel: () => props.getValueLabel,
});

const rootBindings = computed(() => {
  const base = slider.rootAttrs.value;
  if (field === null || !slider.context.isRange()) return mergeProps(base, attrs);
  const {
    id: _fieldId,
    name: _name,
    disabled: _disabled,
    "data-disabled": _fieldDisabled,
    ...restField
  } = field.attrs({
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: asString(attrs["aria-describedby"]),
  });
  const merged = mergeProps(restField, base, attrs);
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

if (field !== null) {
  let registered = false;
  const syncFieldRegistration = () => {
    if (slider.context.isRange()) {
      field.register(root.value);
      registered = true;
    } else if (registered) {
      field.register(null);
      registered = false;
    }
  };
  onMounted(syncFieldRegistration);
  watch(() => slider.context.isRange(), syncFieldRegistration);
  onBeforeUnmount(() => {
    if (registered) field.register(null);
  });
}

provideFamily(SLIDER, slider.context);
defineExpose({ focus: (index = 0) => slider.focus(index) });
</script>

<template>
  <component :is="props.as" v-el v-bind="rootBindings">
    <slot
      :value="(slider.context.value() as SliderShape<Value>)"
      :disabled="slider.context.disabled()"
      :readonly="slider.context.readonly()"
      :required="slider.context.required()"
      :dragging="slider.context.dragging()"
      :orientation="slider.context.orientation()"
    />
    <input ref="hiddenInput" v-bind="slider.hiddenInputAttrs.value" />
  </component>
</template>

<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import {
  useSegmentedInput,
  type HourCycle,
  type TimeInputGranularity,
} from "../shared/segmented-date-time/index.js";
import {
  TIME_INPUT,
  type TimeInputController,
  type TimeInputPublicApi,
  type TimeInputState,
  type TimeInputValueChangeDetails,
} from "./time-input-context.js";
import JokiTimeInputSegment from "./JokiTimeInputSegment.vue";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: TimeInputState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | null | undefined;
    readonly defaultValue?: string | null | undefined;
    readonly granularity?: TimeInputGranularity | undefined;
    readonly hourCycle?: HourCycle | undefined;
    readonly min?: string | undefined;
    readonly max?: string | undefined;
    readonly locale?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly controller?: TimeInputController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    granularity: "minute",
    hourCycle: undefined,
    min: undefined,
    max: undefined,
    locale: undefined,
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
  "update:modelValue": [value: string | null];
  valueChange: [value: string | null, details: TimeInputValueChangeDetails];
}>();

const attrs = useAttrs();
const [root, vEl] = usePolymorphicElement();
const hiddenInput = useTemplateRef<HTMLInputElement>("hiddenInput");

const segmented = useSegmentedInput({
  kind: "time",
  root,
  hiddenInput,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  granularity: () => props.granularity,
  hourCycle: () => props.hourCycle,
  min: () => props.min,
  max: () => props.max,
  locale: () => props.locale,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  form: () => props.form,
  controller: () => props.controller,
  attrs,
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onValueChange: (value, details) => emit("valueChange", value, details),
});

provideFamily(TIME_INPUT, segmented.family);

defineExpose<TimeInputPublicApi>({
  getValue: segmented.getValue,
  setValue: segmented.setValue,
  clear: segmented.clear,
  focus: segmented.focus,
});
</script>

<template>
  <component :is="props.as" v-el v-bind="segmented.rootBindings.value">
    <slot
      :value="segmented.state.value.value"
      :segments="segmented.state.value.segments"
      :disabled="segmented.state.value.disabled"
      :readonly="segmented.state.value.readonly"
      :required="segmented.state.value.required"
      :invalid="segmented.state.value.invalid"
      :empty="segmented.state.value.empty"
    >
      <JokiTimeInputSegment
        v-for="segment in segmented.state.value.segments"
        :key="segment.key"
        :segment="segment"
      />
    </slot>
    <input ref="hiddenInput" v-bind="segmented.hiddenInputBindings.value" />
  </component>
</template>

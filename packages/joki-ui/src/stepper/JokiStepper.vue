<script setup lang="ts">
import { computed, mergeProps, useAttrs, useId, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import {
  STEPPER,
  type StepperChangeDetails,
  type StepperController,
  type StepperOrientation,
  type StepperState,
} from "./stepper-context.js";
import { useJokiStepper } from "./use-joki-stepper.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: StepperState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | null | undefined;
    readonly defaultValue?: string | null;
    readonly orientation?: StepperOrientation;
    readonly linear?: boolean;
    readonly loop?: boolean;
    readonly controller?: StepperController | undefined;
    readonly as?: string;
  }>(),
  {
    modelValue: undefined,
    defaultValue: null,
    orientation: "horizontal",
    linear: true,
    loop: true,
    controller: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string | null];
  valueChange: [value: string | null, details: StepperChangeDetails];
}>();

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");

const stepper = useJokiStepper({
  id: `joki-stepper-${useId()}`,
  root,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  orientation: () => props.orientation,
  linear: () => props.linear,
  loop: () => props.loop,
  controller: () => props.controller,
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onValueChange: (value, details) => emit("valueChange", value, details),
});

provideFamily(STEPPER, stepper);

const bindings = computed(() =>
  mergeProps(
    {
      role: "group",
      "data-orientation": stepper.orientation(),
    },
    attrs,
  ),
);

defineExpose({
  getValue: stepper.getValue,
  setValue: stepper.setValue,
  next: stepper.next,
  previous: stepper.previous,
  focus: stepper.focus,
});
</script>

<template>
  <component :is="props.as" ref="root" v-bind="bindings">
    <slot
      :value="stepper.current()"
      :orientation="stepper.orientation()"
      :has-next="stepper.mounted() && stepper.hasNext()"
      :has-previous="stepper.mounted() && stepper.hasPrevious()"
    />
  </component>
</template>

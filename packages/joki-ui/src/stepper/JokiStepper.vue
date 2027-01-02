<script setup lang="ts">
import { computed, mergeProps, useAttrs, useId } from "vue";
import { provideFamily } from "../shared/context.js";
import {
  STEPPER,
  type StepperController,
  type StepperValueChangeDetails,
  type StepperOrientation,
  type StepperState,
} from "./stepper-context.js";
import { useJokiStepper } from "./use-joki-stepper.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: StepperState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | null | undefined;
    readonly defaultValue?: string | null | undefined;
    readonly orientation?: StepperOrientation | undefined;
    readonly linear?: boolean | undefined;
    readonly loop?: boolean | undefined;
    readonly controller?: StepperController | undefined;
    readonly as?: PolymorphicAs | undefined;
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
  valueChange: [value: string | null, details: StepperValueChangeDetails];
}>();

const attrs = useAttrs();

const stepper = useJokiStepper({
  id: `joki-stepper-${useId()}`,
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
  <component :is="props.as" v-bind="bindings">
    <slot
      :value="stepper.current()"
      :orientation="stepper.orientation()"
      :has-next="stepper.mounted() && stepper.hasNext()"
      :has-previous="stepper.mounted() && stepper.hasPrevious()"
    />
  </component>
</template>

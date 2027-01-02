<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { NUMBER_INPUT } from "./number-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      disabled: boolean;
      atBound: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    disabled: false,
    as: "button",
  },
);

const attrs = useAttrs();
const numberInput = useFamily(NUMBER_INPUT, "JokiNumberInputDecrement", "JokiNumberInput");
const element = useTemplateRef<HTMLElement>("button");
const stepper = numberInput.useStepperButton({
  direction: -1,
  element,
  disabled: () => props.disabled,
  as: () => props.as,
});

const bindings = computed(() => mergeProps(stepper.attrs.value, attrs));
</script>

<template>
  <component :is="props.as" ref="button" v-bind="bindings">
    <slot :disabled="stepper.disabled.value" :at-bound="stepper.atBound.value" />
  </component>
</template>

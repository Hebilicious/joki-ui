<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { STEPPER, STEPPER_ITEM, type StepperStepState } from "./stepper-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: StepperStepState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly value: string;
    readonly disabled?: boolean | undefined;
    readonly completed?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    disabled: false,
    completed: false,
    as: "li",
  },
);

const attrs = useAttrs();
const stepper = useFamily(STEPPER, "JokiStepperItem", "JokiStepper");
const element = useTemplateRef<HTMLElement>("element");

stepper.registerItem({
  value: props.value,
  disabled: () => props.disabled,
  completed: () => props.completed,
  element,
});

const status = () => stepper.statusOf(props.value);
const disabled = () => !stepper.isReachable(props.value);
const orientation = () => stepper.orientation();

provideFamily(STEPPER_ITEM, {
  value: props.value,
  status,
  disabled,
  orientation,
  triggerId: stepper.triggerId(props.value),
  titleId: stepper.titleId(props.value),
  descriptionId: stepper.descriptionId(props.value),
});

const bindings = computed(() =>
  mergeProps(
    {
      role: isTag(props.as, "li") ? undefined : "listitem",
      "data-state": status(),
      "data-disabled": disabled() ? "" : undefined,
      "data-orientation": orientation(),
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" ref="element" v-bind="bindings">
    <slot :status="status()" :disabled="disabled()" :orientation="orientation()" />
  </component>
</template>

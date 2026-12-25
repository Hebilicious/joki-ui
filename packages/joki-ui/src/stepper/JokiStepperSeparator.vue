<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { STEPPER_ITEM, type StepperStepState } from "./stepper-context.js";

defineSlots<{
  default?(props: StepperStepState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "div" },
);

const item = useFamily(STEPPER_ITEM, "JokiStepperSeparator", "JokiStepperItem");
</script>

<template>
  <component
    :is="props.as"
    aria-hidden="true"
    :data-state="item.status()"
    :data-disabled="item.disabled() ? '' : undefined"
    :data-orientation="item.orientation()"
  >
    <slot :status="item.status()" :disabled="item.disabled()" :orientation="item.orientation()" />
  </component>
</template>

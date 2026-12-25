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
  { as: "span" },
);

const item = useFamily(STEPPER_ITEM, "JokiStepperIndicator", "JokiStepperItem");
</script>

<template>
  <component
    :is="props.as"
    :data-state="item.status()"
    :data-disabled="item.disabled() ? '' : undefined"
    :data-orientation="item.orientation()"
  >
    <slot :status="item.status()" :disabled="item.disabled()" :orientation="item.orientation()" />
  </component>
</template>

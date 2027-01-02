<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { STEPPER, type StepperOrientation } from "./stepper-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(props: { readonly orientation: StepperOrientation }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "ol" },
);

const stepper = useFamily(STEPPER, "JokiStepperList", "JokiStepper");
</script>

<template>
  <component :is="props.as" role="list" :data-orientation="stepper.orientation()">
    <slot :orientation="stepper.orientation()" />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { STEPPER, type StepperOrientation } from "./stepper-context.js";
import { resolveLabelledBy } from "./use-joki-stepper.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly orientation: StepperOrientation; readonly active: boolean }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly value: string;
    readonly keepMounted?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    keepMounted: false,
    as: "div",
  },
);

const attrs = useAttrs();
const stepper = useFamily(STEPPER, "JokiStepperPanel", "JokiStepper");

const active = computed(() => stepper.current() === props.value);
const present = computed(() => props.keepMounted || active.value);

const bindings = computed(() =>
  mergeProps(
    {
      id: stepper.panelId(props.value),
      role: "group",
      hidden: active.value ? undefined : true,
      "aria-labelledby": resolveLabelledBy(
        attrs,
        stepper.mounted(),
        stepper.hasTitle(props.value),
        stepper.titleId(props.value),
      ),
      "data-state": active.value ? "active" : "inactive",
      "data-orientation": stepper.orientation(),
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-if="present" v-bind="bindings">
    <slot :orientation="stepper.orientation()" :active="active" />
  </component>
</template>

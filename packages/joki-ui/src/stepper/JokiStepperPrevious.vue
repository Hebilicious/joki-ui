<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { STEPPER } from "./stepper-context.js";
import { buildStepperButtonBindings } from "./use-joki-stepper.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly disabled: boolean }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const stepper = useFamily(STEPPER, "JokiStepperPrevious", "JokiStepper");
const element = useTemplateRef<HTMLElement>("element");

const disabled = computed(() => !stepper.hasPrevious());
const bindings = computed(() =>
  buildStepperButtonBindings({
    tag: props.as,
    disabled: disabled.value,
    attrs,
    element,
    onPress: (event) => stepper.pressPrevious(event),
  }),
);

defineExpose({ focus: () => element.value?.focus({ preventScroll: true }) });
</script>

<template>
  <component :is="props.as" ref="element" v-bind="bindings">
    <slot :disabled="disabled" />
  </component>
</template>

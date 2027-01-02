<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { STEPPER, STEPPER_ITEM, type StepperStepState } from "./stepper-context.js";
import { buildStepperButtonBindings, resolveLabelledBy } from "./use-joki-stepper.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: StepperStepState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const item = useFamily(STEPPER_ITEM, "JokiStepperTrigger", "JokiStepperItem");
const stepper = useFamily(STEPPER, "JokiStepperTrigger", "JokiStepper");
const element = useTemplateRef<HTMLElement>("element");

stepper.registerTrigger(item.value, element);

const bindings = computed(() => {
  const status = item.status();
  const disabled = item.disabled();
  const mounted = stepper.mounted();

  return buildStepperButtonBindings({
    tag: props.as,
    disabled,
    attrs,
    element,
    extra: {
      id: item.triggerId,
      tabindex: stepper.isTabStop(item.value) ? 0 : -1,
      "aria-current": status === "current" ? "step" : undefined,
      "aria-labelledby": resolveLabelledBy(
        attrs,
        mounted,
        stepper.hasTitle(item.value),
        item.titleId,
      ),
      "aria-describedby": mounted && stepper.hasDescription(item.value) ? item.descriptionId : undefined,
      "data-state": status,
      "data-orientation": item.orientation(),
      onFocus: () => stepper.onTriggerFocus(item.value),
      onFocusout: (event: FocusEvent) => stepper.onTriggerFocusout(event),
    },
    onPress: (event) => stepper.pressTrigger(item.value, element.value, event),
    onKeydown: (event) => stepper.onTriggerKeydown(event, element.value),
  });
});

defineExpose({ focus: () => element.value?.focus({ preventScroll: true }) });
</script>

<template>
  <component :is="props.as" ref="element" v-bind="bindings">
    <slot :status="item.status()" :disabled="item.disabled()" :orientation="item.orientation()" />
  </component>
</template>

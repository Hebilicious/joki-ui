<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { CALENDAR } from "./calendar-context.js";
import type { CalendarStepState } from "./calendar-model.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: CalendarStepState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const [element, vEl] = usePolymorphicElement();
const calendar = useFamily(CALENDAR, "JokiCalendarPrevious", "JokiCalendar");

const step = computed(() => calendar.stepState(-1));
const bindings = computed(() => {
  const current = step.value;
  return buildActionBindings({
    as: props.as,
    element: element.value,
    disabled: current.disabled,
    focusableWhenDisabled: true,
    attrs,
    extra: {
      "aria-label": "Previous month",
      "data-disabled": current.disabled ? "" : undefined,
    },
    onPress: (event) => calendar.pressStep(-1, event),
  });
});
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :month="step.month" :disabled="step.disabled">‹</slot>
  </component>
</template>

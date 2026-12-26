<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { CALENDAR } from "./calendar-context.js";
import type { CalendarStepState } from "./calendar-model.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: CalendarStepState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const calendar = useFamily(CALENDAR, "JokiCalendarPrevious", "JokiCalendar");

const step = computed(() => calendar.stepState(-1));
const bindings = computed(() => {
  const current = step.value;
  const isButton = props.as.toLowerCase() === "button";
  const base: Record<string, unknown> = {
    type: isButton ? "button" : undefined,
    role: isButton ? undefined : "button",
    tabindex: isButton ? undefined : 0,
    "aria-label": "Previous month",
    "aria-disabled": current.disabled ? "true" : undefined,
    "data-disabled": current.disabled ? "" : undefined,
    onClick: (event: MouseEvent) => {
      if (current.disabled) {
        event.preventDefault();
        return;
      }
      callEventHandler(attrs.onClick, event);
      if (event.defaultPrevented) return;
      calendar.pressStep(-1, event);
    },
  };
  return mergeProps(base, omitAttrs(attrs, ["onClick"]));
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :month="step.month" :disabled="step.disabled">‹</slot>
  </component>
</template>

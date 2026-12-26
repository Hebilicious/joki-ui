<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { CALENDAR, CALENDAR_GRID } from "./calendar-context.js";
import type { CalendarWeekdayState } from "./calendar-model.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: CalendarWeekdayState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly index: number;
    readonly as?: string;
  }>(),
  { as: "th" },
);

const attrs = useAttrs();
useFamily(CALENDAR_GRID, "JokiCalendarWeekday", "JokiCalendarGrid");
const calendar = useFamily(CALENDAR, "JokiCalendarWeekday", "JokiCalendar");

const state = computed(() => calendar.weekdayState(props.index));
const bindings = computed(() =>
  mergeProps(
    {
      role: "columnheader",
      scope: props.as.toLowerCase() === "th" ? "col" : undefined,
      "aria-label": state.value.name,
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :weekday="state.weekday" :label="state.label" :name="state.name">
      {{ state.label }}
    </slot>
  </component>
</template>

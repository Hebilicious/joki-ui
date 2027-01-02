<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { CALENDAR, CALENDAR_GRID } from "./calendar-context.js";
import type { CalendarGridState } from "./calendar-model.js";
import JokiCalendarWeekdays from "./JokiCalendarWeekdays.vue";
import JokiCalendarWeeks from "./JokiCalendarWeeks.vue";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: CalendarGridState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly offset?: number | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    offset: 0,
    as: "table",
  },
);

const attrs = useAttrs();
const calendar = useFamily(CALENDAR, "JokiCalendarGrid", "JokiCalendar");

const state = computed(() => calendar.gridState(props.offset));
provideFamily(CALENDAR_GRID, {
  offset: () => props.offset,
  state,
});

const bindings = computed(() => mergeProps(calendar.gridAttrs(props.offset), attrs));
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot
      :month="state.month"
      :label="state.label"
      :weekdays="state.weekdays"
      :weeks="state.weeks"
    >
      <JokiCalendarWeekdays />
      <JokiCalendarWeeks />
    </slot>
  </component>
</template>

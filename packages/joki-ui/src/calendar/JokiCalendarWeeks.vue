<script setup lang="ts">
import { useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { CALENDAR, CALENDAR_GRID } from "./calendar-context.js";
import type { CalendarGridCell } from "./calendar-model.js";
import JokiCalendarDay from "./JokiCalendarDay.vue";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly cell: CalendarGridCell }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "tbody" },
);

const attrs = useAttrs();
const grid = useFamily(CALENDAR_GRID, "JokiCalendarWeeks", "JokiCalendarGrid");
useFamily(CALENDAR, "JokiCalendarWeeks", "JokiCalendar");
</script>

<template>
  <component :is="props.as" v-bind="attrs">
    <tr
      v-for="(week, weekIndex) in grid.state.value.weeks"
      :key="`${grid.state.value.month}-${weekIndex}-${week[0]!.date}`"
      role="row"
    >
      <template
        v-for="(cell, cellIndex) in week"
        :key="`${grid.state.value.month}-${weekIndex}-${cellIndex}-${cell.date}`"
      >
        <td v-if="cell.hidden" />
        <slot v-else :cell="cell">
          <JokiCalendarDay :value="cell.date" />
        </slot>
      </template>
    </tr>
  </component>
</template>

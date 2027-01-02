<script setup lang="ts">
import { useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { CALENDAR_GRID } from "./calendar-context.js";
import type { CalendarGridCell } from "./calendar-model.js";
import CalendarCell from "./CalendarCell.vue";
import JokiCalendarDay from "./JokiCalendarDay.vue";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly cell: CalendarGridCell }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "tbody" },
);

const attrs = useAttrs();
const grid = useFamily(CALENDAR_GRID, "JokiCalendarWeeks", "JokiCalendarGrid");
</script>

<template>
  <component :is="props.as" v-bind="attrs">
    <tr
      v-for="(week, weekIndex) in grid.state.value.weeks"
      :key="`${grid.state.value.month}-${weekIndex}-${week[0]!.date}`"
      role="row"
    >
      <CalendarCell
        v-for="(cell, cellIndex) in week"
        :key="`${grid.state.value.month}-${weekIndex}-${cellIndex}-${cell.date}`"
        :hidden="cell.hidden"
      >
        <slot :cell="cell">
          <JokiCalendarDay :value="cell.date" />
        </slot>
      </CalendarCell>
    </tr>
  </component>
</template>

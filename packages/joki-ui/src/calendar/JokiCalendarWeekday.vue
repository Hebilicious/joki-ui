<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { CALENDAR, CALENDAR_GRID } from "./calendar-context.js";
import type { CalendarWeekdayState } from "./calendar-model.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: CalendarWeekdayState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly index: number;
    readonly as?: PolymorphicAs | undefined;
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
      scope: isTag(props.as, "th") ? "col" : undefined,
      "aria-label": state.value.name,
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot v-bind="state">
      {{ state.label }}
    </slot>
  </component>
</template>

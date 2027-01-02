<script setup lang="ts">
import { useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { CALENDAR_GRID } from "./calendar-context.js";
import JokiCalendarWeekday from "./JokiCalendarWeekday.vue";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly index: number }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "thead" },
);

const attrs = useAttrs();
const grid = useFamily(CALENDAR_GRID, "JokiCalendarWeekdays", "JokiCalendarGrid");
</script>

<template>
  <component :is="props.as" v-bind="attrs">
    <tr role="row">
      <template v-for="(weekday, index) in grid.state.value.weekdays" :key="weekday">
        <slot :index="index">
          <JokiCalendarWeekday :index="index" />
        </slot>
      </template>
    </tr>
  </component>
</template>

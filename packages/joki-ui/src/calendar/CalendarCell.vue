<script setup lang="ts">
import type { CalendarGridCell } from "./calendar-model.js";
import JokiCalendarDay from "./JokiCalendarDay.vue";

defineSlots<{
  default?(props: { readonly cell: CalendarGridCell }): unknown;
}>();

const props = defineProps<{
  readonly cell: CalendarGridCell;
}>();
</script>

<template>
  <td v-if="props.cell.hidden" />
  <slot v-else :cell="props.cell">
    <JokiCalendarDay :value="props.cell.date" />
  </slot>
</template>

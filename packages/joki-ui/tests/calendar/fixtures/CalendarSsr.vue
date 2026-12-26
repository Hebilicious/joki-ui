<script setup lang="ts">
import {
  JokiCalendar,
  JokiCalendarGrid,
  JokiCalendarHeading,
  JokiCalendarMonthSelect,
  JokiCalendarNext,
  JokiCalendarPrevious,
  JokiCalendarYearSelect,
  type CalendarValue,
  type ISODate,
  type ISOMonth,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly defaultValue?: CalendarValue | undefined;
    readonly defaultMonth?: ISOMonth | undefined;
    readonly months?: number;
    readonly today?: ISODate | undefined;
    readonly selects?: boolean;
    readonly lang?: string | undefined;
  }>(),
  {
    defaultValue: undefined,
    defaultMonth: undefined,
    months: 1,
    today: undefined,
    selects: false,
    lang: undefined,
  },
);
</script>

<template>
  <div :lang="props.lang">
    <JokiCalendar
      v-if="!props.selects"
      :default-value="props.defaultValue"
      :default-month="props.defaultMonth"
      :months="props.months"
      :today="props.today"
    />
    <JokiCalendar
      v-else
      :default-value="props.defaultValue"
      :default-month="props.defaultMonth"
      :months="props.months"
      :today="props.today"
    >
      <div>
        <JokiCalendarPrevious />
        <JokiCalendarHeading />
        <JokiCalendarMonthSelect />
        <JokiCalendarYearSelect />
        <JokiCalendarNext />
      </div>
      <JokiCalendarGrid :offset="0" />
    </JokiCalendar>
  </div>
</template>

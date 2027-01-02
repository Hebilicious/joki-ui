<script setup lang="ts">
import { JokiCalendar, type CalendarValue, type ISODate, type ISOMonth } from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly defaultValue?: CalendarValue<"single"> | undefined;
    readonly defaultMonth?: ISOMonth | undefined;
    readonly months?: number;
    readonly today?: ISODate | undefined;
    readonly lang?: string | undefined;
  }>(),
  {
    defaultValue: undefined,
    defaultMonth: undefined,
    months: 1,
    today: undefined,
    lang: undefined,
  },
);
</script>

<template>
  <div :lang="props.lang">
    <JokiCalendar
      :default-value="props.defaultValue"
      :default-month="props.defaultMonth"
      :months="props.months"
      :today="props.today"
    />
  </div>
</template>

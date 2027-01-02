<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { CALENDAR } from "./calendar-context.js";
import type { CalendarHeadingState } from "./calendar-model.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: CalendarHeadingState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "h2" },
);

const attrs = useAttrs();
const calendar = useFamily(CALENDAR, "JokiCalendarHeading", "JokiCalendar");

const heading = computed(() => calendar.headingState.value);
const bindings = computed(() =>
  mergeProps(
    {
      id: `${calendar.id}-heading`,
      "aria-live": "polite",
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :month="heading.month" :label="heading.label">{{ heading.label }}</slot>
  </component>
</template>

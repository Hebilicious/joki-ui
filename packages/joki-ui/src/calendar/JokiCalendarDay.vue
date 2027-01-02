<script setup lang="ts">
import { computed, inject, mergeProps, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import type { ISODate } from "../shared/date/index.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { CALENDAR, CALENDAR_GRID } from "./calendar-context.js";
import type { CalendarDayState } from "./calendar-model.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: CalendarDayState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly value: ISODate;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "td" },
);

const attrs = useAttrs();
const calendar = useFamily(CALENDAR, "JokiCalendarDay", "JokiCalendar");
const grid = inject(CALENDAR_GRID, null);
const dayEl = useTemplateRef<HTMLElement>("dayEl");

const offset = computed(() => grid?.offset() ?? 0);
const state = computed(() => calendar.dayState(props.value, offset.value));

watch(
  [dayEl, () => props.value, () => state.value.outside],
  ([el, date, outside], _, onCleanup) => {
    if (el === null) return;
    onCleanup(calendar.registerDay(date, outside, el));
  },
  { flush: "post" },
);

const HANDLED_ATTRS = [
  "onClick",
  "onKeydown",
  "onPointerdown",
  "onMousedown",
  "onPointerenter",
  "onFocus",
] as const;

const bindings = computed(() => {
  const base: Record<string, unknown> = {
    ...calendar.dayAttrs(props.value, offset.value),
    onClick: (event: MouseEvent) => {
      callEventHandler(attrs.onClick, event);
      if (event.defaultPrevented) return;
      calendar.onDayClick(props.value, offset.value, event, dayEl.value);
    },
    onKeydown: (event: KeyboardEvent) => {
      callEventHandler(attrs.onKeydown, event);
      if (event.defaultPrevented) return;
      calendar.onDayKeydown(props.value, event, dayEl.value);
    },
    onPointerdown: (event: PointerEvent) => {
      callEventHandler(attrs.onPointerdown, event);
      calendar.onDayPointerdown(event);
    },
    onMousedown: (event: MouseEvent) => {
      callEventHandler(attrs.onMousedown, event);
      calendar.onDayMousedown(props.value, event);
    },
    onPointerenter: (event: PointerEvent) => {
      callEventHandler(attrs.onPointerenter, event);
      calendar.onDayPointerenter(props.value);
    },
    onFocus: (event: FocusEvent) => {
      callEventHandler(attrs.onFocus, event);
      calendar.onDayFocus(props.value, event);
    },
  };
  return mergeProps(base, omitAttrs(attrs, HANDLED_ATTRS));
});
</script>

<template>
  <component :is="props.as" ref="dayEl" v-bind="bindings">
    <slot
      :date="state.date"
      :label="state.label"
      :selected="state.selected"
      :today="state.today"
      :outside="state.outside"
      :disabled="state.disabled"
      :unavailable="state.unavailable"
      :rangeStart="state.rangeStart"
      :rangeEnd="state.rangeEnd"
      :inRange="state.inRange"
    >
      {{ state.label }}
    </slot>
  </component>
</template>

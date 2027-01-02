<script setup lang="ts" generic="Mode extends CalendarMode = 'single'">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import type { DateMatchers, ISODate, ISOMonth } from "../shared/date/index.js";
import {
  CALENDAR,
  type CalendarAnchorChangeReason,
  type CalendarChangeDetails,
  type CalendarController,
  type CalendarFocusedChangeReason,
  type CalendarMonthChangeReason,
  type CalendarValueChangeReason,
} from "./calendar-context.js";
import type { CalendarMode, CalendarState, CalendarValue } from "./calendar-model.js";
import JokiCalendarGrid from "./JokiCalendarGrid.vue";
import JokiCalendarHeading from "./JokiCalendarHeading.vue";
import JokiCalendarNext from "./JokiCalendarNext.vue";
import JokiCalendarPrevious from "./JokiCalendarPrevious.vue";
import { useCalendarCore } from "./use-calendar-core.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: CalendarState<Mode>): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly mode?: Mode | undefined;
    readonly modelValue?: CalendarValue<Mode> | undefined;
    readonly defaultValue?: CalendarValue<Mode> | undefined;
    readonly month?: ISOMonth | undefined;
    readonly defaultMonth?: ISOMonth | undefined;
    readonly min?: ISODate | undefined;
    readonly max?: ISODate | undefined;
    readonly unavailable?: DateMatchers | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly deselectable?: boolean | undefined;
    readonly months?: number | undefined;
    readonly pageBy?: "month" | "page" | undefined;
    readonly locale?: string | undefined;
    readonly weekStartsOn?: number | undefined;
    readonly weekdayFormat?: "narrow" | "short" | "long" | undefined;
    readonly monthFormat?: "narrow" | "short" | "long" | undefined;
    readonly fixedWeeks?: boolean | undefined;
    readonly showOutsideDays?: boolean | undefined;
    readonly today?: ISODate | undefined;
    readonly timeZone?: string | undefined;
    readonly minDays?: number | undefined;
    readonly maxDays?: number | undefined;
    readonly allowUnavailable?: boolean | undefined;
    readonly controller?: CalendarController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    month: undefined,
    defaultMonth: undefined,
    min: undefined,
    max: undefined,
    unavailable: undefined,
    disabled: false,
    readonly: false,
    deselectable: false,
    months: 1,
    pageBy: "month",
    locale: undefined,
    weekStartsOn: undefined,
    weekdayFormat: "short",
    monthFormat: "long",
    fixedWeeks: false,
    showOutsideDays: true,
    today: undefined,
    timeZone: undefined,
    minDays: undefined,
    maxDays: undefined,
    allowUnavailable: false,
    controller: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: CalendarValue<Mode>];
  valueChange: [value: CalendarValue<Mode>, details: CalendarChangeDetails<CalendarValueChangeReason>];
  "update:month": [month: ISOMonth];
  monthChange: [month: ISOMonth, details: CalendarChangeDetails<CalendarMonthChangeReason>];
  focusedChange: [date: ISODate, details: CalendarChangeDetails<CalendarFocusedChangeReason>];
  anchorChange: [anchor: ISODate | null, details: CalendarChangeDetails<CalendarAnchorChangeReason>];
}>();

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");

const core = useCalendarCore({
  root,
  mode: () => props.mode ?? "single",
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  month: () => props.month,
  defaultMonth: () => props.defaultMonth,
  min: () => props.min,
  max: () => props.max,
  unavailable: () => props.unavailable,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  deselectable: () => props.deselectable,
  months: () => props.months,
  pageBy: () => props.pageBy,
  locale: () => props.locale,
  weekStartsOn: () => props.weekStartsOn,
  weekdayFormat: () => props.weekdayFormat,
  monthFormat: () => props.monthFormat,
  fixedWeeks: () => props.fixedWeeks,
  showOutsideDays: () => props.showOutsideDays,
  today: () => props.today,
  timeZone: () => props.timeZone,
  minDays: () => props.minDays,
  maxDays: () => props.maxDays,
  allowUnavailable: () => props.allowUnavailable,
  controller: () => props.controller,
  onUpdateValue: (value) => emit("update:modelValue", value as CalendarValue<Mode>),
  onValueChange: (value, details) => emit("valueChange", value as CalendarValue<Mode>, details),
  onUpdateMonth: (month) => emit("update:month", month),
  onMonthChange: (month, details) => emit("monthChange", month, details),
  onFocusedChange: (date, details) => emit("focusedChange", date, details),
  onAnchorChange: (anchor, details) => emit("anchorChange", anchor, details),
});

provideFamily(CALENDAR, core.family);

const gridOffsets = computed(() =>
  Array.from({ length: core.family.months.value }, (_, index) => index),
);
const state = computed(() => core.family.state.value as CalendarState<Mode>);
const bindings = computed(() => mergeProps(core.rootAttrs.value, attrs));

defineExpose({
  getValue: core.getValue,
  setValue: core.setValue,
  getMonth: core.getMonth,
  setMonth: core.setMonth,
  previous: core.previous,
  next: core.next,
  focus: core.focus,
});
</script>

<template>
  <component :is="props.as" ref="root" v-bind="bindings">
    <slot
      :value="state.value"
      :month="state.month"
      :mode="state.mode"
      :disabled="state.disabled"
      :readonly="state.readonly"
      :focused="state.focused"
      :anchor="state.anchor"
    >
      <div>
        <JokiCalendarPrevious />
        <JokiCalendarHeading />
        <JokiCalendarNext />
      </div>
      <JokiCalendarGrid v-for="offset in gridOffsets" :key="offset" :offset="offset" />
    </slot>
  </component>
</template>

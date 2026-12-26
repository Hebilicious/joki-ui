<script setup lang="ts">
import { shallowRef, watch } from "vue";
import {
  createCalendarController,
  JokiCalendar,
  JokiCalendarDay,
  JokiCalendarGrid,
  JokiCalendarHeading,
  JokiCalendarMonthSelect,
  JokiCalendarNext,
  JokiCalendarPrevious,
  JokiCalendarWeekday,
  JokiCalendarWeekdays,
  JokiCalendarWeeks,
  JokiCalendarYearSelect,
  type CalendarAnchorChangeReason,
  type CalendarChangeDetails,
  type CalendarFocusedChangeReason,
  type CalendarMode,
  type CalendarMonthChangeReason,
  type CalendarValue,
  type CalendarValueChangeReason,
  type DateMatchers,
  type ISODate,
  type ISOMonth,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly mode?: CalendarMode;
    readonly controlled?: boolean;
    readonly initialValue?: CalendarValue | undefined;
    readonly initialMonth?: ISOMonth | undefined;
    readonly min?: ISODate | undefined;
    readonly max?: ISODate | undefined;
    readonly unavailable?: DateMatchers | undefined;
    readonly disabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly readonly?: boolean;
    readonly deselectable?: boolean;
    readonly months?: number;
    readonly pageBy?: "month" | "page";
    readonly locale?: string | undefined;
    readonly lang?: string | undefined;
    readonly dir?: "ltr" | "rtl" | undefined;
    readonly weekStartsOn?: number | undefined;
    readonly fixedWeeks?: boolean;
    readonly showOutsideDays?: boolean;
    readonly today?: ISODate | undefined;
    readonly minDays?: number | undefined;
    readonly maxDays?: number | undefined;
    readonly allowUnavailable?: boolean;
    readonly selects?: boolean;
    readonly customSlots?: boolean;
    readonly cancelValue?: boolean;
    readonly cancelMonth?: boolean;
    readonly cancelFocus?: boolean;
    readonly cancelAnchor?: boolean;
    readonly delayMonthMs?: number | undefined;
  }>(),
  {
    mode: "single",
    controlled: false,
    initialValue: undefined,
    initialMonth: undefined,
    min: undefined,
    max: undefined,
    unavailable: undefined,
    disabled: false,
    fieldsetDisabled: false,
    readonly: false,
    deselectable: false,
    months: 1,
    pageBy: "month",
    locale: undefined,
    lang: undefined,
    dir: undefined,
    weekStartsOn: undefined,
    fixedWeeks: false,
    showOutsideDays: true,
    today: "2026-10-16",
    minDays: undefined,
    maxDays: undefined,
    allowUnavailable: false,
    selects: false,
    customSlots: false,
    cancelValue: false,
    cancelMonth: false,
    cancelFocus: false,
    cancelAnchor: false,
    delayMonthMs: undefined,
  },
);

const controller = createCalendarController();
const controlledValue = shallowRef<CalendarValue>(props.initialValue ?? (props.mode === "multiple" ? [] : null));
const controlledMonth = shallowRef<ISOMonth | undefined>(props.initialMonth);
const status = shallowRef("");

watch(
  () => props.initialValue,
  (next) => {
    if (next !== undefined) controlledValue.value = next;
  },
);

watch(
  () => props.initialMonth,
  (next) => {
    controlledMonth.value = next;
  },
);

function formatAction(kind: string, value: unknown, reason: string): string {
  const serialized = Array.isArray(value) ? value.join(",") : String(value ?? "");
  return `${kind}:${serialized}:${reason}`;
}

function onValueChange(
  next: CalendarValue,
  details: CalendarChangeDetails<CalendarValueChangeReason>,
): void {
  if (props.cancelValue) {
    details.cancel();
    return;
  }
  status.value = formatAction("value", next, details.reason);
  if (props.controlled) {
    controlledValue.value = next;
  }
}

function onMonthChange(
  next: ISOMonth,
  details: CalendarChangeDetails<CalendarMonthChangeReason>,
): void {
  if (props.cancelMonth) {
    details.cancel();
    return;
  }
  status.value = formatAction("month", next, details.reason);
  if (props.controlled) {
    if (props.delayMonthMs !== undefined) {
      window.setTimeout(() => {
        controlledMonth.value = next;
      }, props.delayMonthMs);
    } else {
      controlledMonth.value = next;
    }
  }
}

function onFocusedChange(
  _date: ISODate,
  details: CalendarChangeDetails<CalendarFocusedChangeReason>,
): void {
  if (props.cancelFocus) {
    details.cancel();
  }
}

function onAnchorChange(
  _anchor: ISODate | null,
  details: CalendarChangeDetails<CalendarAnchorChangeReason>,
): void {
  if (props.cancelAnchor) {
    details.cancel();
  }
}

function jumpToFuture(): void {
  controller.focus("2027-01-15");
}

function replaceControlledRange(): void {
  controlledValue.value = ["2026-10-02", "2026-10-04"];
}

defineExpose({
  controller,
  replaceControlledRange,
});
</script>

<template>
  <div :lang="props.lang" :dir="props.dir" class="calendar-host">
    <fieldset :disabled="props.fieldsetDisabled || undefined">
      <JokiCalendar
        v-if="!props.selects && !props.customSlots"
        class="calendar-root"
        :mode="props.mode"
        :model-value="props.controlled ? controlledValue : undefined"
        :default-value="props.controlled ? undefined : props.initialValue"
        :month="props.controlled ? controlledMonth : undefined"
        :default-month="props.controlled ? undefined : props.initialMonth"
        :min="props.min"
        :max="props.max"
        :unavailable="props.unavailable"
        :disabled="props.disabled"
        :readonly="props.readonly"
        :deselectable="props.deselectable"
        :months="props.months"
        :page-by="props.pageBy"
        :locale="props.locale"
        :week-starts-on="props.weekStartsOn"
        :fixed-weeks="props.fixedWeeks"
        :show-outside-days="props.showOutsideDays"
        :today="props.today"
        :min-days="props.minDays"
        :max-days="props.maxDays"
        :allow-unavailable="props.allowUnavailable"
        :controller="controller"
        @value-change="onValueChange"
        @month-change="onMonthChange"
        @focused-change="onFocusedChange"
        @anchor-change="onAnchorChange"
      />

      <JokiCalendar
        v-else-if="props.selects"
        class="calendar-root"
        :mode="props.mode"
        :model-value="props.controlled ? controlledValue : undefined"
        :default-value="props.controlled ? undefined : props.initialValue"
        :month="props.controlled ? controlledMonth : undefined"
        :default-month="props.controlled ? undefined : props.initialMonth"
        :min="props.min"
        :max="props.max"
        :unavailable="props.unavailable"
        :disabled="props.disabled"
        :readonly="props.readonly"
        :months="props.months"
        :locale="props.locale"
        :today="props.today"
        :controller="controller"
        @value-change="onValueChange"
        @month-change="onMonthChange"
        @focused-change="onFocusedChange"
        @anchor-change="onAnchorChange"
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

      <JokiCalendar
        v-else
        class="calendar-root"
        :mode="props.mode"
        :default-value="props.initialValue"
        :default-month="props.initialMonth"
        :today="props.today"
        :controller="controller"
        @value-change="onValueChange"
        @month-change="onMonthChange"
      >
        <div class="custom-header">
          <JokiCalendarPrevious aria-label="Earlier">Prev</JokiCalendarPrevious>
          <JokiCalendarHeading class="custom-heading" />
          <JokiCalendarNext aria-label="Later">Next</JokiCalendarNext>
        </div>
        <JokiCalendarGrid :offset="0" class="custom-grid">
          <JokiCalendarWeekdays v-slot="{ index }">
            <JokiCalendarWeekday :index="index" class="custom-weekday" />
          </JokiCalendarWeekdays>
          <JokiCalendarWeeks v-slot="{ cell }">
            <JokiCalendarDay :value="cell.date" class="custom-day" />
          </JokiCalendarWeeks>
        </JokiCalendarGrid>
      </JokiCalendar>
    </fieldset>
    <button type="button" class="jump-button" @click="jumpToFuture">Jump to 2027</button>
    <output class="status">{{ status }}</output>
  </div>
</template>

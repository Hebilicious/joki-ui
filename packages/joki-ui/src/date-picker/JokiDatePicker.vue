<script setup lang="ts" generic="Mode extends DatePickerMode = 'single'">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { CALENDAR, type CalendarChangeDetails } from "../calendar/calendar-context.js";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { DateMatchers, ISODate, ISOMonth } from "../shared/date/index.js";
import type { PlacementOptions } from "../shared/placement.js";
import {
  DATE_PICKER,
  type DatePickerController,
  type DatePickerDismissAttemptDetails,
  type DatePickerMode,
  type DatePickerMonthChangeReason,
  type DatePickerOpenChangeReason,
  type DatePickerPublicApi,
  type DatePickerState,
  type DatePickerValue,
  type DatePickerValueChangeReason,
} from "./date-picker-context.js";
import JokiDatePickerContent from "./JokiDatePickerContent.vue";
import JokiDatePickerInput from "./JokiDatePickerInput.vue";
import JokiDatePickerTrigger from "./JokiDatePickerTrigger.vue";
import { useJokiDatePicker } from "./use-joki-date-picker.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: DatePickerState<Mode>): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly mode?: Mode | undefined;
    readonly modelValue?: DatePickerValue<Mode> | undefined;
    readonly defaultValue?: DatePickerValue<Mode> | undefined;
    readonly month?: ISOMonth | undefined;
    readonly defaultMonth?: ISOMonth | undefined;
    readonly open?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly closeOnSelect?: boolean | undefined;
    readonly dismissible?: boolean | undefined;
    readonly placement?: PlacementOptions | undefined;
    readonly min?: ISODate | undefined;
    readonly max?: ISODate | undefined;
    readonly unavailable?: DateMatchers | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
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
    readonly name?: string | undefined;
    readonly startName?: string | undefined;
    readonly endName?: string | undefined;
    readonly form?: string | undefined;
    readonly required?: boolean | undefined;
    readonly controller?: DatePickerController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    month: undefined,
    defaultMonth: undefined,
    open: undefined,
    defaultOpen: false,
    closeOnSelect: true,
    dismissible: true,
    placement: undefined,
    min: undefined,
    max: undefined,
    unavailable: undefined,
    disabled: false,
    readonly: false,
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
    name: undefined,
    startName: undefined,
    endName: undefined,
    form: undefined,
    required: false,
    controller: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: DatePickerValue<Mode>];
  valueChange: [
    value: DatePickerValue<Mode>,
    details: CalendarChangeDetails<DatePickerValueChangeReason>,
  ];
  "update:month": [month: ISOMonth];
  monthChange: [month: ISOMonth, details: CalendarChangeDetails<DatePickerMonthChangeReason>];
  "update:open": [open: boolean];
  openChange: [open: boolean, details: CalendarChangeDetails<DatePickerOpenChangeReason>];
  openChangeComplete: [open: boolean];
  dismissAttempt: [details: DatePickerDismissAttemptDetails];
}>();

const attrs = useAttrs();
const field = useFieldControl();
const [root, vEl] = usePolymorphicElement();
const startHiddenInput = useTemplateRef<HTMLInputElement>("startHidden");
const endHiddenInput = useTemplateRef<HTMLInputElement>("endHidden");

const picker = useJokiDatePicker({
  root,
  startHiddenInput,
  endHiddenInput,
  field,
  mode: () => props.mode ?? "single",
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  month: () => props.month,
  defaultMonth: () => props.defaultMonth,
  open: () => props.open,
  defaultOpen: () => props.defaultOpen,
  closeOnSelect: () => props.closeOnSelect,
  dismissible: () => props.dismissible,
  placement: () => props.placement,
  min: () => props.min,
  max: () => props.max,
  unavailable: () => props.unavailable,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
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
  name: () => props.name,
  startName: () => props.startName,
  endName: () => props.endName,
  form: () => props.form,
  required: () => props.required,
  controller: () => props.controller,
  onUpdateValue: (value) => emit("update:modelValue", value as DatePickerValue<Mode>),
  onValueChange: (value, details) => emit("valueChange", value as DatePickerValue<Mode>, details),
  onUpdateMonth: (month) => emit("update:month", month),
  onMonthChange: (month, details) => emit("monthChange", month, details),
  onUpdateOpen: (open) => emit("update:open", open),
  onOpenChange: (open, details) => emit("openChange", open, details),
  onOpenChangeComplete: (open) => emit("openChangeComplete", open),
  onDismissAttempt: (details) => emit("dismissAttempt", details),
});

provideFamily(DATE_PICKER, picker.family);
provideFamily(CALENDAR, picker.calendarFamily);

const state = computed(() => picker.family.state.value as DatePickerState<Mode>);
const bindings = computed(() => mergeProps(picker.rootAttrs.value, attrs));

defineExpose<DatePickerPublicApi>({
  isOpen: picker.isOpen,
  setOpen: picker.setOpen,
  open: picker.open,
  close: picker.close,
  toggle: picker.toggle,
  getValue: picker.getValue,
  setValue: picker.setValue,
  clear: picker.clear,
  getMonth: picker.getMonth,
  setMonth: picker.setMonth,
  previous: picker.previous,
  next: picker.next,
  focus: picker.focus,
});
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot
      :value="state.value"
      :mode="state.mode"
      :open="state.open"
      :disabled="state.disabled"
      :readonly="state.readonly"
      :invalid="state.invalid"
    >
      <JokiDatePickerInput />
      <JokiDatePickerInput v-if="state.mode === 'range'" end />
      <JokiDatePickerTrigger />
      <JokiDatePickerContent />
    </slot>
    <input
      v-if="picker.startHiddenAttrs.value !== null"
      ref="startHidden"
      v-bind="picker.startHiddenAttrs.value"
    />
    <input
      v-if="picker.endHiddenAttrs.value !== null"
      ref="endHidden"
      v-bind="picker.endHiddenAttrs.value"
    />
  </component>
</template>

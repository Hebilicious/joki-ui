<script setup lang="ts">
import { ref } from "vue";
import {
  JokiCalendarGrid,
  JokiCalendarHeading,
  JokiCalendarNext,
  JokiCalendarPrevious,
  JokiDatePicker,
  JokiDatePickerClear,
  JokiDatePickerContent,
  JokiDatePickerHint,
  JokiDatePickerInput,
  JokiDatePickerPreset,
  JokiDatePickerTrigger,
  type CalendarChangeDetails,
  type DateMatchers,
  type DatePickerController,
  type DatePickerDismissAttemptDetails,
  type DatePickerMode,
  type DatePickerMonthChangeReason,
  type DatePickerOpenChangeReason,
  type DatePickerValue,
  type DatePickerValueChangeReason,
  type ISODate,
  type ISOMonth,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly mode?: DatePickerMode;
    readonly initialValue?: DatePickerValue | undefined;
    readonly controlled?: boolean;
    readonly controlledOpen?: boolean;
    readonly defaultOpen?: boolean;
    readonly defaultMonth?: ISOMonth | undefined;
    readonly today?: ISODate;
    readonly min?: ISODate | undefined;
    readonly max?: ISODate | undefined;
    readonly unavailable?: DateMatchers | undefined;
    readonly closeOnSelect?: boolean;
    readonly dismissible?: boolean;
    readonly keepMounted?: boolean;
    readonly required?: boolean;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly lang?: string | undefined;
    readonly name?: string;
    readonly startName?: string;
    readonly endName?: string;
    readonly presetValue?: DatePickerValue;
    readonly presetLabel?: string;
    readonly controller?: DatePickerController | undefined;
    readonly cancelValueChange?: boolean;
    readonly cancelOpenChange?: boolean;
  }>(),
  {
    mode: "single",
    initialValue: undefined,
    controlled: false,
    controlledOpen: false,
    defaultOpen: false,
    defaultMonth: undefined,
    today: "2026-10-16",
    min: undefined,
    max: undefined,
    unavailable: undefined,
    closeOnSelect: true,
    dismissible: true,
    keepMounted: false,
    required: false,
    disabled: false,
    readonly: false,
    lang: undefined,
    name: "dueDate",
    startName: "start",
    endName: "end",
    presetValue: "2026-12-25",
    presetLabel: "Christmas 2026",
    controller: undefined,
    cancelValueChange: false,
    cancelOpenChange: false,
  },
);

const modelValue = ref<DatePickerValue>(props.initialValue ?? null);
const openModel = ref<boolean>(props.defaultOpen);
const status = ref("");
const submitted = ref("");
const dismissLog = ref<string[]>([]);
const completeLog = ref<boolean[]>([]);

function formatAction(kind: string, val: unknown, reason: string): string {
  return `${kind}:${JSON.stringify(val)}:${reason}`;
}

function onValueChange(
  next: DatePickerValue,
  details: CalendarChangeDetails<DatePickerValueChangeReason>,
) {
  if (props.cancelValueChange) {
    details.cancel();
    return;
  }
  status.value = formatAction("value", next, details.reason);
}

function onMonthChange(
  next: ISOMonth,
  details: CalendarChangeDetails<DatePickerMonthChangeReason>,
) {
  status.value = formatAction("month", next, details.reason);
}

function onOpenChange(
  next: boolean,
  details: CalendarChangeDetails<DatePickerOpenChangeReason>,
) {
  if (props.cancelOpenChange) {
    details.cancel();
    return;
  }
  status.value = formatAction("open", next, details.reason);
}

function onDismissAttempt(details: DatePickerDismissAttemptDetails) {
  dismissLog.value = [...dismissLog.value, details.reason];
}

function onOpenChangeComplete(open: boolean) {
  completeLog.value = [...completeLog.value, open];
}

function onSubmit(event: Event) {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  submitted.value = JSON.stringify([...new FormData(form).entries()]);
}
</script>

<template>
  <div :lang="props.lang" style="padding: 40px">
    <form @submit="onSubmit">
      <JokiDatePicker
        class="date-picker-root"
        :mode="props.mode"
        :model-value="props.controlled ? modelValue : undefined"
        :default-value="props.controlled ? undefined : props.initialValue"
        :open="props.controlledOpen ? openModel : undefined"
        :default-open="props.controlledOpen ? undefined : props.defaultOpen"
        :default-month="props.defaultMonth"
        :today="props.today"
        :min="props.min"
        :max="props.max"
        :unavailable="props.unavailable"
        :close-on-select="props.closeOnSelect"
        :dismissible="props.dismissible"
        :required="props.required"
        :disabled="props.disabled"
        :readonly="props.readonly"
        :name="props.mode === 'single' ? props.name : undefined"
        :start-name="props.mode === 'range' ? props.startName : undefined"
        :end-name="props.mode === 'range' ? props.endName : undefined"
        :controller="props.controller"
        @update:model-value="(v) => (modelValue = v)"
        @update:open="(o) => (openModel = o)"
        @value-change="onValueChange"
        @month-change="onMonthChange"
        @open-change="onOpenChange"
        @open-change-complete="onOpenChangeComplete"
        @dismiss-attempt="onDismissAttempt"
      >
        <JokiDatePickerInput
          :aria-label="props.mode === 'range' ? 'Start date' : 'Due date'"
        />
        <JokiDatePickerInput v-if="props.mode === 'range'" end aria-label="End date" />
        <JokiDatePickerTrigger />
        <JokiDatePickerClear>Clear</JokiDatePickerClear>
        <JokiDatePickerHint />
        <JokiDatePickerContent :keep-mounted="props.keepMounted">
          <div>
            <JokiDatePickerPreset :value="props.presetValue">
              {{ props.presetLabel }}
            </JokiDatePickerPreset>
          </div>
          <div>
            <JokiCalendarPrevious />
            <JokiCalendarHeading />
            <JokiCalendarNext />
          </div>
          <JokiCalendarGrid />
        </JokiDatePickerContent>
      </JokiDatePicker>
      <button type="submit">Submit</button>
      <button type="reset">Reset</button>
    </form>
    <output class="status" aria-label="Last action">{{ status }}</output>
    <output class="submitted" aria-label="Submitted">{{ submitted }}</output>
    <output class="dismiss-log">{{ dismissLog.join(",") }}</output>
    <output class="complete-log">{{ completeLog.join(",") }}</output>
  </div>
</template>

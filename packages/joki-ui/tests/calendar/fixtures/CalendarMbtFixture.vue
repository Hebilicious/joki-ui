<script setup lang="ts">
import {
  JokiCalendar,
  type CalendarMode,
  type CalendarValue,
  type DateMatchers,
  type ISODate,
  type ISOMonth,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly mode?: CalendarMode;
    readonly modelValue?: CalendarValue | undefined;
    readonly defaultValue?: CalendarValue | undefined;
    readonly month?: ISOMonth | undefined;
    readonly defaultMonth?: ISOMonth | undefined;
    readonly min?: ISODate | undefined;
    readonly max?: ISODate | undefined;
    readonly unavailable?: DateMatchers | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly deselectable?: boolean;
    readonly minDays?: number | undefined;
    readonly maxDays?: number | undefined;
    readonly today?: ISODate | undefined;
    readonly locale?: string;
  }>(),
  {
    mode: "single",
    modelValue: undefined,
    defaultValue: undefined,
    month: undefined,
    defaultMonth: "2026-10",
    min: undefined,
    max: undefined,
    unavailable: undefined,
    disabled: false,
    readonly: false,
    deselectable: false,
    minDays: undefined,
    maxDays: undefined,
    today: "2026-10-16",
    locale: "en-US",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: CalendarValue];
  "update:month": [month: ISOMonth];
}>();
</script>

<template>
  <JokiCalendar
    class="calendar-mbt"
    :mode="props.mode"
    :model-value="props.modelValue"
    :default-value="props.defaultValue"
    :month="props.month"
    :default-month="props.defaultMonth"
    :min="props.min"
    :max="props.max"
    :unavailable="props.unavailable"
    :disabled="props.disabled"
    :readonly="props.readonly"
    :deselectable="props.deselectable"
    :min-days="props.minDays"
    :max-days="props.maxDays"
    :today="props.today"
    :locale="props.locale"
    @update:model-value="emit('update:modelValue', $event)"
    @update:month="emit('update:month', $event)"
  />
</template>

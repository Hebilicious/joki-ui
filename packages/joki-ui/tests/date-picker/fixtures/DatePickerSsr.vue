<script setup lang="ts">
import {
  JokiDatePicker,
  JokiDatePickerContent,
  JokiDatePickerHint,
  JokiDatePickerInput,
  JokiDatePickerTrigger,
  type DatePickerMode,
  type DatePickerValue,
  type ISODate,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly mode?: DatePickerMode;
    readonly defaultValue?: DatePickerValue | undefined;
    readonly today?: ISODate;
    readonly required?: boolean;
  }>(),
  {
    mode: "single",
    defaultValue: undefined,
    today: "2026-10-16",
    required: false,
  },
);
</script>

<template>
  <div>
    <form>
      <JokiDatePicker
        class="date-picker-ssr"
        :mode="props.mode"
        :default-value="props.defaultValue"
        :today="props.today"
        :required="props.required"
        :name="props.mode === 'single' ? 'dueDate' : undefined"
        :start-name="props.mode === 'range' ? 'start' : undefined"
        :end-name="props.mode === 'range' ? 'end' : undefined"
      >
        <JokiDatePickerInput :aria-label="props.mode === 'range' ? 'Start date' : 'Due date'" />
        <JokiDatePickerInput v-if="props.mode === 'range'" end aria-label="End date" />
        <JokiDatePickerTrigger />
        <JokiDatePickerHint />
        <JokiDatePickerContent />
      </JokiDatePicker>
    </form>
  </div>
</template>

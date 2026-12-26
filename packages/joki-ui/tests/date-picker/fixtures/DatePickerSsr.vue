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
    readonly lang?: string | undefined;
    readonly name?: string;
    readonly startName?: string;
    readonly endName?: string;
  }>(),
  {
    mode: "single",
    defaultValue: undefined,
    today: "2026-10-16",
    required: false,
    lang: undefined,
    name: "dueDate",
    startName: "start",
    endName: "end",
  },
);
</script>

<template>
  <div :lang="props.lang">
    <form>
      <JokiDatePicker
        class="date-picker-ssr"
        :mode="props.mode"
        :default-value="props.defaultValue"
        :today="props.today"
        :required="props.required"
        :name="props.mode === 'single' ? props.name : undefined"
        :start-name="props.mode === 'range' ? props.startName : undefined"
        :end-name="props.mode === 'range' ? props.endName : undefined"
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

<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiDateInput,
  JokiField,
  JokiFieldLabel,
  type DateInputGranularity,
  type DateInputValueChangeDetails,
  type HourCycle,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly defaultValue?: string | null;
    readonly granularity?: DateInputGranularity;
    readonly hourCycle?: HourCycle | undefined;
    readonly locale?: string | undefined;
    readonly lang?: string | undefined;
    readonly name?: string | undefined;
    readonly required?: boolean;
  }>(),
  {
    defaultValue: null,
    granularity: "day",
    hourCycle: undefined,
    locale: undefined,
    lang: undefined,
    name: "start",
    required: false,
  },
);

const lastChange = shallowRef("");

function onValueChange(value: string | null, details: DateInputValueChangeDetails): void {
  lastChange.value = `${String(value)}:${details.reason}`;
}
</script>

<template>
  <div :lang="props.lang">
    <JokiField>
      <JokiFieldLabel>Start date</JokiFieldLabel>
      <JokiDateInput
        data-testid="ssr-root"
        :default-value="props.defaultValue"
        :granularity="props.granularity"
        :hour-cycle="props.hourCycle"
        :locale="props.locale"
        :name="props.name"
        :required="props.required"
        @value-change="onValueChange"
      />
    </JokiField>
    <output data-testid="ssr-last-change">{{ lastChange }}</output>
  </div>
</template>

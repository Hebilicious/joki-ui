<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiDateInput,
  JokiField,
  JokiFieldLabel,
  type DateInputGranularity,
  type DateInputValueChangeDetails,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly defaultValue?: string | null;
    readonly granularity?: DateInputGranularity;
    readonly locale?: string | undefined;
    readonly lang?: string | undefined;
  }>(),
  {
    defaultValue: null,
    granularity: "day",
    locale: undefined,
    lang: undefined,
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
        name="start"
        :default-value="props.defaultValue"
        :granularity="props.granularity"
        :locale="props.locale"
        @value-change="onValueChange"
      />
    </JokiField>
    <output data-testid="ssr-last-change">{{ lastChange }}</output>
  </div>
</template>

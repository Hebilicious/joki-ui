<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiField,
  JokiFieldLabel,
  JokiTimeInput,
  type TimeInputValueChangeDetails,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly defaultValue?: string | null;
    readonly locale?: string | undefined;
    readonly lang?: string | undefined;
  }>(),
  {
    defaultValue: null,
    locale: undefined,
    lang: undefined,
  },
);

const lastChange = shallowRef("");

function onValueChange(value: string | null, details: TimeInputValueChangeDetails): void {
  lastChange.value = `${String(value)}:${details.reason}`;
}
</script>

<template>
  <div :lang="props.lang">
    <JokiField>
      <JokiFieldLabel>Start time</JokiFieldLabel>
      <JokiTimeInput
        data-testid="ssr-root"
        name="time"
        :default-value="props.defaultValue"
        :locale="props.locale"
        @value-change="onValueChange"
      />
    </JokiField>
    <output data-testid="ssr-last-change">{{ lastChange }}</output>
  </div>
</template>

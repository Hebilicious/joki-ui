<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiDatePicker,
  JokiDatePickerClear,
  JokiDatePickerContent,
  JokiDatePickerInput,
  JokiDatePickerTrigger,
  type ISODate,
} from "joki-ui";

const dueDate = ref<ISODate | null>("2027-01-20");
</script>

<template>
  <div class="jk-stack" style="max-width: 320px">
    <JokiDatePicker v-model="dueDate" default-month="2027-01">
      <div class="jk-row" style="gap: 6px; flex-wrap: nowrap">
        <JokiDatePickerInput class="jk-input" aria-label="Due date" />
        <JokiDatePickerTrigger class="jk-btn" aria-label="Open calendar">📅</JokiDatePickerTrigger>
        <JokiDatePickerClear class="jk-btn" aria-label="Clear">×</JokiDatePickerClear>
      </div>
      <JokiDatePickerContent class="jk-panel jk-cal" />
    </JokiDatePicker>
    <span class="jk-code-pill">ISO: {{ dueDate ?? "null" }}</span>
  </div>
</template>

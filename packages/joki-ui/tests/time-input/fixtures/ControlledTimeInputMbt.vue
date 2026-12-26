<script setup lang="ts">
import {
  JokiTimeInput,
  type HourCycle,
  type TimeInputController,
  type TimeInputValueChangeDetails,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly modelValue?: string | null;
    readonly defaultValue?: string | null;
    readonly hourCycle?: HourCycle;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly dir?: "ltr" | "rtl";
    readonly cancelValue?: string | null | undefined;
    readonly controller?: TimeInputController | undefined;
  }>(),
  {
    controlled: true,
    modelValue: null,
    defaultValue: "09:30",
    hourCycle: 12,
    disabled: false,
    readonly: false,
    dir: "ltr",
    cancelValue: undefined,
    controller: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string | null];
}>();

function handleValueChange(value: string | null, details: TimeInputValueChangeDetails): void {
  if (props.cancelValue !== undefined && value === props.cancelValue) {
    details.cancel();
  }
}
</script>

<template>
  <div :dir="props.dir" style="padding: 16px">
    <button type="button" data-testid="mbt-outside">Outside</button>
    <form @submit.prevent>
      <JokiTimeInput
        data-testid="mbt-root"
        aria-label="Time"
        name="time"
        locale="en-US"
        :hour-cycle="props.hourCycle"
        :model-value="props.controlled ? props.modelValue : undefined"
        :default-value="props.defaultValue"
        :disabled="props.disabled"
        :readonly="props.readonly"
        :controller="props.controller"
        style="display: inline-flex; gap: 4px"
        @update:model-value="(next) => emit('update:modelValue', next)"
        @value-change="handleValueChange"
      />
    </form>
  </div>
</template>

<script setup lang="ts">
import {
  JokiDateInput,
  type DateInputController,
  type DateInputValueChangeDetails,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly modelValue?: string | null;
    readonly defaultValue?: string | null;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly dir?: "ltr" | "rtl";
    readonly cancelValue?: string | null | undefined;
    readonly controller?: DateInputController | undefined;
  }>(),
  {
    controlled: true,
    modelValue: null,
    defaultValue: "2026-11-02",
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

function handleValueChange(value: string | null, details: DateInputValueChangeDetails): void {
  if (props.cancelValue !== undefined && value === props.cancelValue) {
    details.cancel();
  }
}
</script>

<template>
  <div :dir="props.dir" style="padding: 16px">
    <button type="button" data-testid="mbt-outside">Outside</button>
    <form @submit.prevent>
      <JokiDateInput
        data-testid="mbt-root"
        aria-label="Date"
        name="date"
        locale="en-US"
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

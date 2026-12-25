<script setup lang="ts">
import { JokiInput, JokiInputClear, JokiInputGroup } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue: string;
    readonly defaultValue?: string | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly onFormReset?: (() => void) | undefined;
  }>(),
  {
    defaultValue: undefined,
    disabled: false,
    readonly: false,
    onFormReset: undefined,
  },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();

function handleFormReset(): void {
  props.onFormReset?.();
}
</script>

<template>
  <form @submit.prevent @reset="handleFormReset">
    <JokiInputGroup data-testid="mbt-group">
      <span data-testid="mbt-prefix">https://</span>
      <JokiInput
        aria-label="Site"
        name="site"
        :model-value="props.modelValue"
        :default-value="props.defaultValue"
        :disabled="props.disabled"
        :readonly="props.readonly"
        @update:model-value="(value) => emit('update:modelValue', value)"
      />
      <JokiInputClear aria-label="Clear site">×</JokiInputClear>
    </JokiInputGroup>
  </form>
</template>

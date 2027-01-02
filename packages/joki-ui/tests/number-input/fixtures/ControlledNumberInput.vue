<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiNumberInput,
  JokiNumberInputDecrement,
  JokiNumberInputIncrement,
  JokiNumberInputControl,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: number | null;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
  }>(),
  {
    modelValue: 5,
    disabled: false,
    readonly: false,
  },
);

const emit = defineEmits<{ "update:modelValue": [value: number | null] }>();
const commits = shallowRef(0);
</script>

<template>
  <form @submit.prevent>
    <JokiNumberInput
      :model-value="props.modelValue"
      :default-value="5"
      name="count"
      :min="0"
      :max="10"
      :step="1"
      :large-step="5"
      :small-step="0.5"
      :disabled="props.disabled"
      :readonly="props.readonly"
      @update:model-value="(next) => emit('update:modelValue', next)"
      @value-commit="commits += 1"
    >
      <JokiNumberInputDecrement aria-label="Decrease count">-</JokiNumberInputDecrement>
      <JokiNumberInputControl aria-label="Count" />
      <JokiNumberInputIncrement aria-label="Increase count">+</JokiNumberInputIncrement>
    </JokiNumberInput>
  </form>
  <output data-testid="commits">{{ commits }}</output>
</template>

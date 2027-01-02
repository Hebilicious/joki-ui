<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiNumberInput,
  JokiNumberInputDecrement,
  JokiNumberInputIncrement,
  JokiNumberInputControl,
} from "../../../src/index.js";

const props = withDefaults(defineProps<{ readonly disabled?: boolean }>(), {
  disabled: false,
});

const submitted = shallowRef("");

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  submitted.value = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
}
</script>

<template>
  <form @submit="onSubmit">
    <JokiField name="budget" :disabled="props.disabled">
      <JokiFieldLabel>Budget</JokiFieldLabel>
      <JokiNumberInput
        :default-value="null"
        :min="0"
        :max="5000"
        :step="10"
        required
        locale="en-US"
        :format="{ style: 'currency', currency: 'USD' }"
      >
        <JokiNumberInputDecrement aria-label="Decrease budget">-</JokiNumberInputDecrement>
        <JokiNumberInputControl />
        <JokiNumberInputIncrement aria-label="Increase budget">+</JokiNumberInputIncrement>
      </JokiNumberInput>
      <JokiFieldDescription>Monthly limit in USD.</JokiFieldDescription>
      <JokiFieldError data-testid="budget-error">Budget is required.</JokiFieldError>
    </JokiField>
    <button type="submit">Submit</button>
  </form>
  <output data-testid="field-submitted">{{ submitted }}</output>
</template>

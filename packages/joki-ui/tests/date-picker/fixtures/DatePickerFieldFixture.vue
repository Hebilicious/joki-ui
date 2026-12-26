<script setup lang="ts">
import { ref } from "vue";
import {
  JokiDatePicker,
  JokiDatePickerContent,
  JokiDatePickerHint,
  JokiDatePickerInput,
  JokiDatePickerTrigger,
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly required?: boolean;
  }>(),
  {
    disabled: false,
    required: false,
  },
);

const mounted = ref(true);
const submitted = ref("");

function onSubmit(event: Event) {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  submitted.value = JSON.stringify([...new FormData(form).entries()]);
}
</script>

<template>
  <div style="padding: 40px">
    <form @submit="onSubmit">
      <JokiField class="field" name="dueDate" :disabled="props.disabled">
        <JokiFieldLabel>Due date</JokiFieldLabel>
        <JokiDatePicker
          v-if="mounted"
          class="date-picker"
          today="2026-10-16"
          :required="props.required"
        >
          <JokiDatePickerInput />
          <JokiDatePickerTrigger />
          <JokiDatePickerHint />
          <JokiDatePickerContent />
        </JokiDatePicker>
        <JokiFieldDescription>When the task must be finished.</JokiFieldDescription>
        <JokiFieldError class="field-error" />
      </JokiField>
      <button type="submit">Submit</button>
      <button type="button" @click="mounted = false">Remove date picker</button>
    </form>
    <output class="submitted" aria-label="Submitted">{{ submitted }}</output>
  </div>
</template>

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
  type DatePickerValue,
  type ISODate,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly required?: boolean;
    readonly initialValue?: DatePickerValue | undefined;
    readonly today?: ISODate;
    readonly name?: string;
    readonly label?: string;
    readonly description?: string;
  }>(),
  {
    disabled: false,
    required: false,
    initialValue: undefined,
    today: "2026-10-16",
    name: "dueDate",
    label: "Due date",
    description: "When the task must be finished.",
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
      <JokiField class="field" :name="props.name" :disabled="props.disabled">
        <JokiFieldLabel>{{ props.label }}</JokiFieldLabel>
        <JokiDatePicker
          v-if="mounted"
          class="date-picker"
          :default-value="props.initialValue"
          :today="props.today"
          :required="props.required"
        >
          <JokiDatePickerInput />
          <JokiDatePickerTrigger />
          <JokiDatePickerHint />
          <JokiDatePickerContent />
        </JokiDatePicker>
        <JokiFieldDescription>{{ props.description }}</JokiFieldDescription>
        <JokiFieldError class="field-error" />
      </JokiField>
      <button type="submit">Submit</button>
      <button type="button" @click="mounted = false">Remove date picker</button>
    </form>
    <output class="submitted" aria-label="Submitted">{{ submitted }}</output>
  </div>
</template>

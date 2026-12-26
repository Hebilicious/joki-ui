<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiTimeInput,
  JokiTimeInputSegment,
  type HourCycle,
  type TimeInputController,
  type TimeInputGranularity,
  type TimeInputValueChangeDetails,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly defaultValue?: string | null | undefined;
    readonly granularity?: TimeInputGranularity;
    readonly hourCycle?: HourCycle | undefined;
    readonly min?: string | undefined;
    readonly max?: string | undefined;
    readonly locale?: string | undefined;
    readonly dir?: "ltr" | "rtl" | undefined;
    readonly disabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly fieldDisabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly fieldName?: string | undefined;
    readonly customSlot?: boolean;
    readonly cancelValue?: string | null | undefined;
    readonly controller?: TimeInputController | undefined;
  }>(),
  {
    defaultValue: undefined,
    granularity: "minute",
    hourCycle: undefined,
    min: undefined,
    max: undefined,
    locale: undefined,
    dir: undefined,
    disabled: false,
    fieldsetDisabled: false,
    fieldDisabled: false,
    readonly: false,
    required: false,
    fieldName: undefined,
    customSlot: false,
    cancelValue: undefined,
    controller: undefined,
  },
);

const submitted = shallowRef("");
const changes = shallowRef<string[]>([]);

function handleValueChange(value: string | null, details: TimeInputValueChangeDetails): void {
  if (props.cancelValue !== undefined && value === props.cancelValue) {
    details.cancel();
    return;
  }
  changes.value = [...changes.value, `${String(value)}:${details.reason}`];
}

function handleSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const entries = [...new FormData(form).entries()].map(([k, v]) => [k, String(v)]);
  submitted.value = JSON.stringify(entries);
}
</script>

<template>
  <div :dir="props.dir" style="padding: 16px">
    <button type="button">Before</button>
    <form @submit="handleSubmit">
      <fieldset :disabled="props.fieldsetDisabled">
        <JokiField :name="props.fieldName" :disabled="props.fieldDisabled">
          <JokiFieldLabel>Start time</JokiFieldLabel>
          <JokiFieldDescription>Enter a valid time</JokiFieldDescription>
          <JokiTimeInput
            data-testid="time-root"
            :default-value="props.defaultValue"
            :granularity="props.granularity"
            :hour-cycle="props.hourCycle"
            :min="props.min"
            :max="props.max"
            :locale="props.locale"
            :disabled="props.disabled"
            :readonly="props.readonly"
            :required="props.required"
            :name="props.fieldName !== undefined ? undefined : 'time'"
            :controller="props.controller"
            style="display: inline-flex; gap: 4px; padding: 6px 12px"
            @value-change="handleValueChange"
          >
            <template v-if="props.customSlot" #default="{ segments }">
              <JokiTimeInputSegment
                v-for="segment in segments"
                :key="segment.key"
                :segment="segment"
                class="custom-seg"
              />
            </template>
          </JokiTimeInput>
          <JokiFieldError data-testid="field-error" />
        </JokiField>
      </fieldset>
      <button type="submit">Save</button>
      <button type="reset">Reset</button>
    </form>
    <button type="button" @click="props.controller?.setValue('14:30')">Set time</button>
    <button type="button" @click="props.controller?.clear()">Clear time</button>
    <output aria-label="Submitted">{{ submitted }}</output>
    <output data-testid="changes">{{ changes.join(",") }}</output>
    <output data-testid="last-change">{{ changes[changes.length - 1] ?? "" }}</output>
  </div>
</template>

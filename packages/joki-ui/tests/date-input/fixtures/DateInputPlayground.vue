<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import {
  JokiDateInput,
  JokiDateInputSegment,
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  type DateInputController,
  type DateInputGranularity,
  type DateInputValueChangeDetails,
  type DateMatchers,
  type HourCycle,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly initialValue?: string | null;
    readonly defaultValue?: string | null | undefined;
    readonly granularity?: DateInputGranularity;
    readonly hourCycle?: HourCycle | undefined;
    readonly min?: string | undefined;
    readonly max?: string | undefined;
    readonly unavailable?: DateMatchers | undefined;
    readonly locale?: string | undefined;
    readonly lang?: string | undefined;
    readonly dir?: "ltr" | "rtl" | undefined;
    readonly disabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly fieldDisabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly fieldName?: string | undefined;
    readonly withField?: boolean;
    readonly withSubmitButton?: boolean;
    readonly withExtraTextField?: boolean;
    readonly customSlot?: boolean;
    readonly cancelValue?: string | null | undefined;
    readonly controller?: DateInputController | undefined;
  }>(),
  {
    controlled: false,
    initialValue: null,
    defaultValue: undefined,
    granularity: "day",
    hourCycle: undefined,
    min: undefined,
    max: undefined,
    unavailable: undefined,
    locale: undefined,
    lang: undefined,
    dir: undefined,
    disabled: false,
    fieldsetDisabled: false,
    fieldDisabled: false,
    readonly: false,
    required: false,
    name: undefined,
    fieldName: undefined,
    withField: true,
    withSubmitButton: true,
    withExtraTextField: false,
    customSlot: false,
    cancelValue: undefined,
    controller: undefined,
  },
);

const model = shallowRef<string | null>(props.initialValue);
const submitted = shallowRef("");
const changes = shallowRef<string[]>([]);
const dateInputRef = useTemplateRef<InstanceType<typeof JokiDateInput>>("dateInput");

function handleValueChange(value: string | null, details: DateInputValueChangeDetails): void {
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

defineExpose({
  model,
  dateInputRef,
});
</script>

<template>
  <div :lang="props.lang" :dir="props.dir" style="padding: 16px">
    <button type="button">Before</button>
    <form @submit="handleSubmit">
      <fieldset :disabled="props.fieldsetDisabled">
        <JokiField v-if="props.withField" :name="props.fieldName" :disabled="props.fieldDisabled">
          <JokiFieldLabel>Start date</JokiFieldLabel>
          <JokiFieldDescription>Enter a valid date</JokiFieldDescription>
          <JokiDateInput
            ref="dateInput"
            data-testid="date-root"
            :model-value="props.controlled ? model : undefined"
            :default-value="props.defaultValue"
            :granularity="props.granularity"
            :hour-cycle="props.hourCycle"
            :min="props.min"
            :max="props.max"
            :unavailable="props.unavailable"
            :locale="props.locale"
            :disabled="props.disabled"
            :readonly="props.readonly"
            :required="props.required"
            :name="props.name ?? (props.fieldName !== undefined ? undefined : 'start')"
            :controller="props.controller"
            style="display: inline-flex; gap: 4px; padding: 6px 12px"
            @update:model-value="(next) => (model = next)"
            @value-change="handleValueChange"
          >
            <template v-if="props.customSlot" #default="{ segments }">
              <JokiDateInputSegment
                v-for="segment in segments"
                :key="segment.key"
                :segment="segment"
                class="custom-seg"
              />
            </template>
          </JokiDateInput>
          <JokiFieldError data-testid="field-error" />
        </JokiField>
        <JokiDateInput
          v-else
          ref="dateInput"
          data-testid="date-root"
          aria-label="Start date"
          :model-value="props.controlled ? model : undefined"
          :default-value="props.defaultValue"
          :granularity="props.granularity"
          :hour-cycle="props.hourCycle"
          :min="props.min"
          :max="props.max"
          :unavailable="props.unavailable"
          :locale="props.locale"
          :disabled="props.disabled"
          :readonly="props.readonly"
          :required="props.required"
          :name="props.name"
          :controller="props.controller"
          style="display: inline-flex; gap: 4px; padding: 6px 12px"
          @update:model-value="(next) => (model = next)"
          @value-change="handleValueChange"
        />
        <input v-if="props.withExtraTextField" aria-label="Note" name="note" />
      </fieldset>
      <button v-if="props.withSubmitButton" type="submit">Save</button>
      <button type="reset">Reset</button>
    </form>
    <button type="button">After</button>
    <button type="button" @click="props.controller?.setValue('2026-12-25')">Set date</button>
    <button type="button" @click="props.controller?.clear()">Clear date</button>
    <output aria-label="Submitted">{{ submitted }}</output>
    <output data-testid="changes">{{ changes.join(",") }}</output>
    <output data-testid="last-change">{{ changes[changes.length - 1] ?? "" }}</output>
  </div>
</template>

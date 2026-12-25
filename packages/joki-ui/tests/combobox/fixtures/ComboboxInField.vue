<script setup lang="ts">
import { shallowRef } from "vue";
import JokiCombobox from "../../../src/combobox/JokiCombobox.vue";
import JokiComboboxContent from "../../../src/combobox/JokiComboboxContent.vue";
import JokiComboboxInput from "../../../src/combobox/JokiComboboxInput.vue";
import JokiComboboxList from "../../../src/combobox/JokiComboboxList.vue";
import JokiComboboxOption from "../../../src/combobox/JokiComboboxOption.vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import type { CountryOption } from "./CountryCombobox.vue";

const props = withDefaults(
  defineProps<{
    readonly options: readonly CountryOption[];
    readonly initialValue?: string | null;
    readonly fieldDisabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly required?: boolean;
    readonly invalid?: boolean | undefined;
    readonly selectedLabel?: string | undefined;
  }>(),
  {
    initialValue: null,
    fieldDisabled: false,
    fieldsetDisabled: false,
    required: false,
    invalid: undefined,
    selectedLabel: undefined,
  },
);

const value = shallowRef<string | null>(props.initialValue);
const submitted = shallowRef("");

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  submitted.value = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
}
</script>

<template>
  <form @submit="onSubmit">
    <fieldset :disabled="fieldsetDisabled">
      <JokiField name="country" :disabled="fieldDisabled" :invalid="invalid">
        <JokiFieldLabel>Country</JokiFieldLabel>
        <JokiCombobox v-model="value" :options="options" :required="required" :selected-label="selectedLabel">
          <JokiComboboxInput />
          <JokiComboboxContent>
            <JokiComboboxList aria-label="Country">
              <JokiComboboxOption v-for="(option, index) in options" :key="option.value" :index="index">
                {{ option.label }}
              </JokiComboboxOption>
            </JokiComboboxList>
          </JokiComboboxContent>
        </JokiCombobox>
        <JokiFieldDescription>Choose your destination country.</JokiFieldDescription>
        <JokiFieldError>Country is required.</JokiFieldError>
      </JokiField>
    </fieldset>
    <button type="submit">Submit</button>
    <button type="reset">Reset</button>
    <output aria-label="Submitted">{{ submitted }}</output>
  </form>
</template>

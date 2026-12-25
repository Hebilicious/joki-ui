<script setup lang="ts">
import { shallowRef } from "vue";
import JokiAutocomplete from "../../../src/autocomplete/JokiAutocomplete.vue";
import JokiAutocompleteContent from "../../../src/autocomplete/JokiAutocompleteContent.vue";
import JokiAutocompleteInput from "../../../src/autocomplete/JokiAutocompleteInput.vue";
import JokiAutocompleteItem from "../../../src/autocomplete/JokiAutocompleteItem.vue";
import JokiAutocompleteList from "../../../src/autocomplete/JokiAutocompleteList.vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import type { FruitOption } from "./FruitAutocomplete.vue";

const props = withDefaults(
  defineProps<{
    readonly items: readonly FruitOption[];
    readonly defaultValue?: string;
    readonly fieldsetDisabled?: boolean;
    readonly required?: boolean;
  }>(),
  {
    defaultValue: "",
    fieldsetDisabled: false,
    required: false,
  },
);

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
      <JokiField name="fruit">
        <JokiFieldLabel>Fruit</JokiFieldLabel>
        <JokiAutocomplete :default-value="props.defaultValue" :items="items" :required="required">
          <JokiAutocompleteInput />
          <JokiAutocompleteContent v-slot="{ items: visible }">
            <JokiAutocompleteList aria-label="Fruit">
              <JokiAutocompleteItem v-for="(item, index) in visible" :key="item.value" :index="index">
                {{ item.label }}
              </JokiAutocompleteItem>
            </JokiAutocompleteList>
          </JokiAutocompleteContent>
        </JokiAutocomplete>
        <JokiFieldDescription>Pick or enter any fruit.</JokiFieldDescription>
        <JokiFieldError>Fruit is required.</JokiFieldError>
      </JokiField>
    </fieldset>
    <button type="submit">Submit</button>
    <button type="reset">Reset</button>
    <output aria-label="Submitted">{{ submitted }}</output>
  </form>
</template>

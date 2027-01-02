<script setup lang="ts">
import { ref, type Ref } from "vue";
import {
  JokiAutocomplete,
  JokiAutocompleteInput,
  JokiCheckbox,
  JokiCheckboxGroup,
  JokiColorPicker,
  JokiColorPickerInput,
  JokiCombobox,
  JokiComboboxInput,
  JokiDateInput,
  JokiDatePicker,
  JokiDatePickerInput,
  JokiInput,
  JokiListbox,
  JokiListboxOption,
  JokiNumberInput,
  JokiNumberInputControl,
  JokiOtpInput,
  JokiOtpInputSlot,
  JokiPasswordInput,
  JokiPasswordInputControl,
  JokiRadio,
  JokiRadioGroup,
  JokiRating,
  JokiRatingItem,
  JokiSegmentedControl,
  JokiSegmentedControlItem,
  JokiSelect,
  JokiSelectTrigger,
  JokiSlider,
  JokiSliderControl,
  JokiSliderThumb,
  JokiSliderTrack,
  JokiSwitch,
  JokiTextarea,
  JokiTimeInput,
  JokiTokenInput,
  JokiTokenInputEditor,
  type AutocompleteItemData,
  type ComboboxItemData,
  type SelectItemData,
  type TokenInputValue,
} from "../../../src/index.js";

export type FormResetControlName =
  | "checkbox"
  | "switch"
  | "checkbox-group"
  | "radio-group"
  | "segmented-control"
  | "listbox"
  | "number-input"
  | "slider"
  | "otp-input"
  | "color-picker"
  | "date-input"
  | "time-input"
  | "date-picker"
  | "token-input"
  | "input"
  | "password-input"
  | "autocomplete"
  | "textarea"
  | "select"
  | "combobox"
  | "rating";

const props = withDefaults(
  defineProps<{
    readonly control: FormResetControlName;
    readonly withDefault?: boolean;
    readonly cancelReset?: boolean;
  }>(),
  {
    withDefault: false,
    cancelReset: false,
  },
);

const selectItems: readonly SelectItemData<string>[] = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
  { value: "c", label: "Gamma" },
];
const comboboxItems: readonly ComboboxItemData<string>[] = selectItems;
const autocompleteItems: readonly AutocompleteItemData[] = [
  { value: "alpha", label: "Alpha" },
  { value: "beta", label: "Beta" },
  { value: "gamma", label: "Gamma" },
];

const boolModel = ref<boolean>(props.withDefault ? false : true);
const groupModel = ref<string[]>(["b"]);
const choiceModel = ref<string | null>("b");
const numberModel = ref<number | null>(20);
const sliderModel = ref<number>(20);
const otpModel = ref<string>("2222");
const colorModel = ref<string>("#00ff00");
const dateModel = ref<string | null>("2026-02-20");
const timeModel = ref<string | null>("10:30");
const tokenModel = ref<TokenInputValue>(["beta"]);
const textModel = ref<string>("beta");
const ratingModel = ref<number | null>(3);

const events = ref<string[]>([]);

function recordValueChange(details: { cancel(): void }): void {
  events.value.push("valueChange");
  if (props.cancelReset) details.cancel();
}

function recordUpdate(apply: () => void): void {
  events.value.push("update:modelValue");
  apply();
}

const controlState: Record<FormResetControlName, { readonly model: Ref<unknown>; readonly mutated: unknown }> = {
  checkbox: { model: boolModel, mutated: false },
  switch: { model: boolModel, mutated: false },
  "checkbox-group": { model: groupModel, mutated: ["c"] },
  "radio-group": { model: choiceModel, mutated: "c" },
  "segmented-control": { model: choiceModel, mutated: "c" },
  listbox: { model: choiceModel, mutated: "c" },
  "number-input": { model: numberModel, mutated: 30 },
  slider: { model: sliderModel, mutated: 30 },
  "otp-input": { model: otpModel, mutated: "3333" },
  "color-picker": { model: colorModel, mutated: "#0000ff" },
  "date-input": { model: dateModel, mutated: "2026-03-30" },
  "time-input": { model: timeModel, mutated: "14:45" },
  "date-picker": { model: dateModel, mutated: "2026-03-30" },
  "token-input": { model: tokenModel, mutated: ["gamma"] },
  input: { model: textModel, mutated: "gamma" },
  "password-input": { model: textModel, mutated: "gamma" },
  autocomplete: { model: textModel, mutated: "gamma" },
  textarea: { model: textModel, mutated: "gamma" },
  select: { model: choiceModel, mutated: "c" },
  combobox: { model: choiceModel, mutated: "c" },
  rating: { model: ratingModel, mutated: 4 },
};

function mutate(): void {
  events.value = [];
  const entry = controlState[props.control];
  entry.model.value = entry.mutated;
}

function currentValue(): unknown {
  return controlState[props.control].model.value;
}
</script>

<template>
  <form data-testid="reset-form" @submit.prevent>
    <JokiCheckbox
      v-if="props.control === 'checkbox'"
      aria-label="Check"
      :model-value="boolModel"
      :default-checked="props.withDefault ? true : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (boolModel = next === true))"
    />

    <JokiSwitch
      v-else-if="props.control === 'switch'"
      aria-label="Toggle"
      :model-value="boolModel"
      :default-checked="props.withDefault ? true : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (boolModel = next))"
    />

    <JokiCheckboxGroup
      v-else-if="props.control === 'checkbox-group'"
      aria-label="Choices"
      :model-value="groupModel"
      :default-value="props.withDefault ? ['a'] : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (groupModel = next))"
    >
      <JokiCheckbox value="a" aria-label="A" />
      <JokiCheckbox value="b" aria-label="B" />
      <JokiCheckbox value="c" aria-label="C" />
    </JokiCheckboxGroup>

    <JokiRadioGroup
      v-else-if="props.control === 'radio-group'"
      aria-label="Radio"
      :model-value="choiceModel"
      :default-value="props.withDefault ? 'a' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (choiceModel = next))"
    >
      <JokiRadio value="a">A</JokiRadio>
      <JokiRadio value="b">B</JokiRadio>
      <JokiRadio value="c">C</JokiRadio>
    </JokiRadioGroup>

    <JokiSegmentedControl
      v-else-if="props.control === 'segmented-control'"
      aria-label="Segmented"
      :model-value="choiceModel"
      :default-value="props.withDefault ? 'a' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (choiceModel = next))"
    >
      <JokiSegmentedControlItem value="a">A</JokiSegmentedControlItem>
      <JokiSegmentedControlItem value="b">B</JokiSegmentedControlItem>
      <JokiSegmentedControlItem value="c">C</JokiSegmentedControlItem>
    </JokiSegmentedControl>

    <JokiListbox
      v-else-if="props.control === 'listbox'"
      aria-label="Listbox"
      :model-value="choiceModel"
      :default-value="props.withDefault ? 'a' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (choiceModel = next))"
    >
      <JokiListboxOption value="a">A</JokiListboxOption>
      <JokiListboxOption value="b">B</JokiListboxOption>
      <JokiListboxOption value="c">C</JokiListboxOption>
    </JokiListbox>

    <JokiNumberInput
      v-else-if="props.control === 'number-input'"
      :model-value="numberModel"
      :default-value="props.withDefault ? 10 : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (numberModel = next))"
    >
      <JokiNumberInputControl aria-label="Number" />
    </JokiNumberInput>

    <JokiSlider
      v-else-if="props.control === 'slider'"
      :model-value="sliderModel"
      :default-value="props.withDefault ? 10 : undefined"
      :min="0"
      :max="100"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (sliderModel = next))"
    >
      <JokiSliderControl>
        <JokiSliderTrack>
          <JokiSliderThumb aria-label="Level" />
        </JokiSliderTrack>
      </JokiSliderControl>
    </JokiSlider>

    <JokiOtpInput
      v-else-if="props.control === 'otp-input'"
      aria-label="Code"
      :length="4"
      :model-value="otpModel"
      :default-value="props.withDefault ? '1111' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (otpModel = next))"
    >
      <JokiOtpInputSlot v-for="i in 4" :key="i - 1" :index="i - 1" />
    </JokiOtpInput>

    <JokiColorPicker
      v-else-if="props.control === 'color-picker'"
      :model-value="colorModel"
      :default-value="props.withDefault ? '#ff0000' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (colorModel = next))"
    >
      <JokiColorPickerInput aria-label="Color" />
    </JokiColorPicker>

    <JokiDateInput
      v-else-if="props.control === 'date-input'"
      aria-label="Date"
      :model-value="dateModel"
      :default-value="props.withDefault ? '2026-01-10' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (dateModel = next))"
    />

    <JokiTimeInput
      v-else-if="props.control === 'time-input'"
      aria-label="Time"
      :model-value="timeModel"
      :default-value="props.withDefault ? '08:15' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (timeModel = next))"
    />

    <JokiDatePicker
      v-else-if="props.control === 'date-picker'"
      :model-value="dateModel"
      :default-value="props.withDefault ? '2026-01-10' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (dateModel = next))"
    >
      <JokiDatePickerInput aria-label="Pick date" />
    </JokiDatePicker>

    <JokiTokenInput
      v-else-if="props.control === 'token-input'"
      :model-value="tokenModel"
      :default-value="props.withDefault ? ['alpha'] : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (tokenModel = next))"
    >
      <JokiTokenInputEditor aria-label="Tokens" />
    </JokiTokenInput>

    <JokiInput
      v-else-if="props.control === 'input'"
      aria-label="Text"
      :model-value="textModel"
      :default-value="props.withDefault ? 'alpha' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (textModel = next))"
    />

    <JokiPasswordInput
      v-else-if="props.control === 'password-input'"
      :model-value="textModel"
      :default-value="props.withDefault ? 'alpha' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (textModel = next))"
    >
      <JokiPasswordInputControl aria-label="Password" />
    </JokiPasswordInput>

    <JokiAutocomplete
      v-else-if="props.control === 'autocomplete'"
      :items="autocompleteItems"
      :model-value="textModel"
      :default-value="props.withDefault ? 'alpha' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (textModel = next))"
    >
      <JokiAutocompleteInput aria-label="Autocomplete" />
    </JokiAutocomplete>

    <JokiTextarea
      v-else-if="props.control === 'textarea'"
      aria-label="Notes"
      :model-value="textModel"
      :default-value="props.withDefault ? 'alpha' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (textModel = next))"
    />

    <JokiSelect
      v-else-if="props.control === 'select'"
      :items="selectItems"
      :model-value="choiceModel"
      :default-value="props.withDefault ? 'a' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (choiceModel = next))"
    >
      <JokiSelectTrigger aria-label="Select">{{ choiceModel ?? "None" }}</JokiSelectTrigger>
    </JokiSelect>

    <JokiCombobox
      v-else-if="props.control === 'combobox'"
      :items="comboboxItems"
      :model-value="choiceModel"
      :default-value="props.withDefault ? 'a' : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (choiceModel = next))"
    >
      <JokiComboboxInput aria-label="Combobox" />
    </JokiCombobox>

    <JokiRating
      v-else-if="props.control === 'rating'"
      aria-label="Rating"
      :model-value="ratingModel"
      :default-value="props.withDefault ? 2 : undefined"
      @value-change="(_next, details) => recordValueChange(details)"
      @update:model-value="(next) => recordUpdate(() => (ratingModel = next))"
      v-slot="{ items }"
    >
      <JokiRatingItem v-for="star in items" :key="star" :value="star">{{ star }}</JokiRatingItem>
    </JokiRating>

    <button type="button" data-testid="mutate" @click="mutate">Mutate</button>
    <button type="reset" data-testid="reset">Reset</button>
    <output data-testid="value">{{ JSON.stringify(currentValue()) }}</output>
    <output data-testid="events">{{ JSON.stringify(events) }}</output>
  </form>
</template>

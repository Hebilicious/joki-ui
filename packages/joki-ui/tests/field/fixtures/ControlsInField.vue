<script setup lang="ts">
import { shallowRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import JokiRadio from "../../../src/radio/JokiRadio.vue";
import JokiRadioGroup from "../../../src/radio/JokiRadioGroup.vue";
import JokiSegmentedControl from "../../../src/segmented-control/JokiSegmentedControl.vue";
import JokiSegmentedControlItem from "../../../src/segmented-control/JokiSegmentedControlItem.vue";
import JokiSwitch from "../../../src/switch/JokiSwitch.vue";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly required?: boolean;
    readonly invalid?: boolean | undefined;
  }>(),
  { disabled: false, required: false, invalid: undefined },
);

const enabled = shallowRef(false);
const plan = shallowRef<string | null>(null);
const viewMode = shallowRef<string | null>(null);
</script>

<template>
  <form @submit.prevent>
    <JokiField name="alerts" :disabled="props.disabled" :invalid="props.invalid" data-testid="switch-field">
      <JokiFieldLabel>Email alerts</JokiFieldLabel>
      <JokiFieldDescription>Toggle alert emails.</JokiFieldDescription>
      <JokiSwitch v-model="enabled" :required="props.required" />
      <JokiFieldError>Alerts required.</JokiFieldError>
    </JokiField>

    <JokiField name="plan" :disabled="props.disabled" :invalid="props.invalid" data-testid="radio-field">
      <JokiFieldLabel>Billing plan</JokiFieldLabel>
      <JokiRadioGroup v-model="plan" :required="props.required">
        <JokiRadio value="pro">Pro</JokiRadio>
        <JokiRadio value="team">Team</JokiRadio>
      </JokiRadioGroup>
      <JokiFieldDescription>Pick a plan.</JokiFieldDescription>
      <JokiFieldError>Plan required.</JokiFieldError>
    </JokiField>

    <JokiField name="view" :disabled="props.disabled" :invalid="props.invalid" data-testid="segmented-field">
      <JokiFieldLabel>Layout view</JokiFieldLabel>
      <JokiSegmentedControl v-model="viewMode" :required="props.required">
        <JokiSegmentedControlItem value="list">List</JokiSegmentedControlItem>
        <JokiSegmentedControlItem value="grid">Grid</JokiSegmentedControlItem>
      </JokiSegmentedControl>
      <JokiFieldDescription>Pick a layout.</JokiFieldDescription>
      <JokiFieldError>Layout required.</JokiFieldError>
    </JokiField>
  </form>
</template>

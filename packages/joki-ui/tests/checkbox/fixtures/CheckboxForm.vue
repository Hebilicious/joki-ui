<script setup lang="ts">
import { ref, shallowRef } from "vue";
import JokiCheckbox from "../../../src/checkbox/JokiCheckbox.vue";
import JokiCheckboxGroup from "../../../src/checkbox/JokiCheckboxGroup.vue";
import JokiCheckboxIndicator from "../../../src/checkbox/JokiCheckboxIndicator.vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import type { CheckedState } from "../../../src/shared/toggle-control.js";

const props = withDefaults(
  defineProps<{
    readonly initialTerms?: CheckedState;
    readonly requireTerms?: boolean;
    readonly requireToppings?: boolean;
    readonly readonlyMode?: boolean;
    readonly cancelTerms?: boolean;
    readonly initialToppings?: readonly string[];
  }>(),
  {
    initialTerms: false,
    requireTerms: false,
    requireToppings: false,
    readonlyMode: false,
    cancelTerms: false,
    initialToppings: () => ["cheese"],
  },
);

const terms = shallowRef<CheckedState>(props.initialTerms);
const toppings = ref<string[]>([...props.initialToppings]);
const fieldsetDisabled = shallowRef(false);
const submitted = shallowRef("");
const submitCount = shallowRef(0);

function onTermsUpdate(next: CheckedState): void {
  if (props.cancelTerms) return;
  terms.value = next;
}

function onSubmit(event: Event): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  submitCount.value += 1;
  submitted.value = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
}
</script>

<template>
  <div>
    <button type="button">Before</button>

    <form id="checkbox-form" @submit="onSubmit">
      <div>
        <label for="terms-checkbox">Accept the terms</label>
        <JokiCheckbox
          id="terms-checkbox"
          :model-value="terms"
          name="terms"
          value="yes"
          :required="props.requireTerms"
          :readonly="props.readonlyMode"
          @update:model-value="onTermsUpdate"
        >
          <JokiCheckboxIndicator class="checkbox-indicator">
            <template #default="{ indeterminate }">{{ indeterminate ? "-" : "✓" }}</template>
          </JokiCheckboxIndicator>
        </JokiCheckbox>
      </div>

      <label>
        <JokiCheckbox default-checked="indeterminate" name="partial" value="half">
          <JokiCheckboxIndicator class="checkbox-indicator">
            <template #default="{ indeterminate }">{{ indeterminate ? "-" : "✓" }}</template>
          </JokiCheckboxIndicator>
        </JokiCheckbox>
        Partial selection
      </label>

      <label>
        <JokiCheckbox default-checked disabled name="locked" value="yes">
          <JokiCheckboxIndicator class="checkbox-indicator">✓</JokiCheckboxIndicator>
        </JokiCheckbox>
        Locked option
      </label>

      <label>
        <JokiCheckbox default-checked :readonly="props.readonlyMode" name="readonly-option" value="yes">
          <JokiCheckboxIndicator class="checkbox-indicator">✓</JokiCheckboxIndicator>
        </JokiCheckbox>
        Read-only option
      </label>

      <fieldset :disabled="fieldsetDisabled">
        <legend>Extras</legend>
        <label>
          <JokiCheckbox default-checked name="gift" value="yes">
            <JokiCheckboxIndicator class="checkbox-indicator">✓</JokiCheckboxIndicator>
          </JokiCheckbox>
          Gift wrap
        </label>
      </fieldset>

      <JokiField name="toppings">
        <JokiFieldLabel>Toppings</JokiFieldLabel>
        <JokiCheckboxGroup
          v-model="toppings"
          :all-values="['cheese', 'mushrooms', 'olives']"
          :required="props.requireToppings"
          :readonly="props.readonlyMode"
        >
          <label>
            <JokiCheckbox parent>
              <JokiCheckboxIndicator class="checkbox-indicator">
                <template #default="{ indeterminate }">{{ indeterminate ? "-" : "✓" }}</template>
              </JokiCheckboxIndicator>
            </JokiCheckbox>
            All toppings
          </label>
          <label>
            <JokiCheckbox value="cheese">
              <JokiCheckboxIndicator class="checkbox-indicator">✓</JokiCheckboxIndicator>
            </JokiCheckbox>
            Cheese
          </label>
          <label>
            <JokiCheckbox value="mushrooms">
              <JokiCheckboxIndicator class="checkbox-indicator">✓</JokiCheckboxIndicator>
            </JokiCheckbox>
            Mushrooms
          </label>
          <label>
            <JokiCheckbox value="olives">
              <JokiCheckboxIndicator class="checkbox-indicator">✓</JokiCheckboxIndicator>
            </JokiCheckbox>
            Olives
          </label>
        </JokiCheckboxGroup>
        <JokiFieldDescription>Choose your toppings</JokiFieldDescription>
        <JokiFieldError>Pick at least one topping</JokiFieldError>
      </JokiField>

      <button type="submit">Save</button>
      <button type="reset">Reset</button>
    </form>

    <label>
      <JokiCheckbox form="checkbox-form" name="remote" value="enabled">
        <JokiCheckboxIndicator class="checkbox-indicator">✓</JokiCheckboxIndicator>
      </JokiCheckbox>
      Remote sync
    </label>

    <button type="button" @click="terms = terms === true ? false : true">Toggle terms externally</button>
    <button type="button" @click="terms = 'indeterminate'">Set terms indeterminate</button>
    <button type="button" @click="fieldsetDisabled = !fieldsetDisabled">Toggle fieldset</button>

    <output data-testid="terms-model">{{ String(terms) }}</output>
    <output data-testid="toppings-model">{{ toppings.join(",") }}</output>
    <output data-testid="submit-count">{{ submitCount }}</output>
    <output data-testid="submitted">{{ submitted }}</output>
  </div>
</template>

<script setup lang="ts">
import { shallowRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldControl from "../../../src/field/JokiFieldControl.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import JokiFieldLegend from "../../../src/field/JokiFieldLegend.vue";
import JokiFieldSet from "../../../src/field/JokiFieldSet.vue";

const props = withDefaults(defineProps<{ readonly disabled?: boolean }>(), { disabled: false });
const isDisabled = shallowRef(props.disabled);
const lastSubmitted = shallowRef<string>("");

function onSubmit(event: Event): void {
  const form = event.target as HTMLFormElement;
  const entries = Array.from(new FormData(form).entries()).map(([k, v]) => `${k}=${String(v)}`);
  lastSubmitted.value = entries.join("&");
}
</script>

<template>
  <form data-testid="set-form" @submit.prevent="onSubmit">
    <JokiFieldSet :disabled="isDisabled" data-testid="shipping-set">
      <JokiFieldLegend data-testid="shipping-legend">Shipping address</JokiFieldLegend>
      <JokiFieldDescription data-testid="shipping-desc">Where to send your order.</JokiFieldDescription>

      <JokiField name="city" data-testid="city-field">
        <JokiFieldLabel data-testid="city-label">City</JokiFieldLabel>
        <JokiFieldControl type="text" value="Calpheon" required data-testid="city-input" />
        <JokiFieldDescription data-testid="city-desc">City or town.</JokiFieldDescription>
        <JokiFieldError data-testid="city-error">City is required.</JokiFieldError>
      </JokiField>

      <JokiField name="postal">
        <JokiFieldLabel>Postal code</JokiFieldLabel>
        <JokiFieldControl type="text" required />
      </JokiField>
    </JokiFieldSet>

    <button type="button" @click="isDisabled = !isDisabled">Toggle disabled</button>
    <button type="submit">Submit set</button>
    <output data-testid="submitted-data">{{ lastSubmitted }}</output>
  </form>
</template>

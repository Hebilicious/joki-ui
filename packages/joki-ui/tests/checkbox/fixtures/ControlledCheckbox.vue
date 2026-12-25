<script setup lang="ts">
import { shallowRef } from "vue";
import JokiCheckbox from "../../../src/checkbox/JokiCheckbox.vue";
import JokiCheckboxIndicator from "../../../src/checkbox/JokiCheckboxIndicator.vue";
import type { CheckedState } from "../../../src/shared/toggle-control.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue: CheckedState;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
  }>(),
  { disabled: false, readonly: false },
);
const emit = defineEmits<{ "update:modelValue": [value: CheckedState] }>();
const submits = shallowRef(0);

function onSubmit(event: Event): void {
  event.preventDefault();
  submits.value += 1;
}
</script>

<template>
  <form @submit="onSubmit">
    <label for="mbt-checkbox">Subscribe</label>
    <JokiCheckbox
      id="mbt-checkbox"
      :model-value="props.modelValue"
      :disabled="props.disabled"
      :readonly="props.readonly"
      name="subscribe"
      value="yes"
      @update:model-value="emit('update:modelValue', $event)"
    >
      <JokiCheckboxIndicator class="indicator">✓</JokiCheckboxIndicator>
    </JokiCheckbox>
    <button type="submit">Submit</button>
    <output data-testid="submits">{{ submits }}</output>
  </form>
</template>

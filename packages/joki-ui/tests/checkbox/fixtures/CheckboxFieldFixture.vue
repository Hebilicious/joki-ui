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
    readonly disabledField?: boolean;
    readonly disabledGroupField?: boolean;
  }>(),
  { disabledField: false, disabledGroupField: false },
);

const accepted = shallowRef<CheckedState>(false);
const roles = ref<string[]>([]);
const submitCount = shallowRef(0);

function onSubmit(event: Event): void {
  event.preventDefault();
  submitCount.value += 1;
}
</script>

<template>
  <form @submit="onSubmit">
    <JokiField name="agree" :disabled="props.disabledField" data-testid="standalone-field">
      <JokiFieldLabel>Agree to policy</JokiFieldLabel>
      <JokiCheckbox v-model="accepted" required value="yes">
        <JokiCheckboxIndicator>✓</JokiCheckboxIndicator>
      </JokiCheckbox>
      <JokiFieldDescription>Must be accepted before continuing</JokiFieldDescription>
      <JokiFieldError>Policy agreement is required</JokiFieldError>
    </JokiField>

    <JokiField name="roles" :disabled="props.disabledGroupField" data-testid="group-field">
      <JokiFieldLabel>Roles</JokiFieldLabel>
      <JokiCheckboxGroup v-model="roles" required>
        <label>
          <JokiCheckbox parent />
          All roles
        </label>
        <label>
          <JokiCheckbox value="admin" />
          Admin
        </label>
        <label>
          <JokiCheckbox value="editor" />
          Editor
        </label>
        <JokiField name="nested-viewer" data-testid="nested-field">
          <JokiFieldLabel>Viewer</JokiFieldLabel>
          <JokiCheckbox value="viewer" />
          <JokiFieldDescription>Read-only access</JokiFieldDescription>
        </JokiField>
      </JokiCheckboxGroup>
      <JokiFieldDescription>Select at least one role</JokiFieldDescription>
      <JokiFieldError>Choose a role</JokiFieldError>
    </JokiField>

    <button type="submit">Submit</button>
    <output data-testid="submit-count">{{ submitCount }}</output>
  </form>
</template>

<script setup lang="ts">
import {
  JokiField,
  JokiFieldLabel,
  JokiPasswordInput,
  JokiPasswordInputControl,
  JokiPasswordInputToggle,
} from "../../../src/index.js";

const props = defineProps<{
  readonly modelValue: string;
  readonly defaultValue: string;
  readonly visible: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
  "update:visible": [visible: boolean];
}>();

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
}
</script>

<template>
  <form data-testid="mbt-form" @submit="onSubmit">
    <JokiField name="password">
      <JokiFieldLabel>Password</JokiFieldLabel>
      <JokiPasswordInput
        data-testid="mbt-root"
        :model-value="props.modelValue"
        :default-value="props.defaultValue"
        :visible="props.visible"
        :disabled="props.disabled"
        :readonly="props.readonly"
        @update:model-value="(value) => emit('update:modelValue', value)"
        @update:visible="(value) => emit('update:visible', value)"
      >
        <span data-testid="mbt-prefix" aria-hidden="true">Key</span>
        <JokiPasswordInputControl data-testid="mbt-control" />
        <JokiPasswordInputToggle data-testid="mbt-toggle" aria-label="Show password">
          Toggle
        </JokiPasswordInputToggle>
      </JokiPasswordInput>
    </JokiField>
    <button type="submit">Submit</button>
    <button type="reset">Reset</button>
  </form>
</template>

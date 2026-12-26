<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiTokenInput,
  JokiTokenInputEditor,
  JokiTokenInputToken,
  JokiTokenInputTokenRemove,
  type TokenInputValue,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly required?: boolean;
    readonly name?: string;
    readonly defaultValue?: TokenInputValue;
  }>(),
  {
    disabled: false,
    required: false,
    name: "prompt",
    defaultValue: () => [],
  },
);

const submitted = shallowRef(false);

function onSubmit(event: Event): void {
  event.preventDefault();
  submitted.value = true;
}
</script>

<template>
  <form @submit="onSubmit">
    <JokiField :name="props.name" :disabled="props.disabled">
      <JokiFieldLabel>Prompt</JokiFieldLabel>
      <JokiTokenInput :default-value="props.defaultValue" :required="props.required">
        <JokiTokenInputEditor placeholder="Type a prompt" />
        <template #token="{ token }">
          <JokiTokenInputToken>
            {{ token.label }}
            <JokiTokenInputTokenRemove>×</JokiTokenInputTokenRemove>
          </JokiTokenInputToken>
        </template>
      </JokiTokenInput>
      <JokiFieldDescription>Use @ to mention files</JokiFieldDescription>
      <JokiFieldError match="valueMissing">Prompt is required</JokiFieldError>
    </JokiField>
    <button type="submit">Submit</button>
    <output aria-label="FormSubmitted">{{ submitted ? "yes" : "no" }}</output>
  </form>
</template>

<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiInput,
  JokiInputClear,
  JokiInputGroup,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly invalid?: boolean | undefined;
    readonly disabled?: boolean;
  }>(),
  { invalid: undefined, disabled: false },
);

const website = shallowRef("example.com");
</script>

<template>
  <form data-testid="ssr-form" @submit.prevent>
    <JokiField name="email" :invalid="props.invalid" :disabled="props.disabled">
      <JokiFieldLabel>Email</JokiFieldLabel>
      <JokiInput type="email" default-value="ada@example.com" required />
      <JokiFieldDescription>Your work email.</JokiFieldDescription>
      <JokiFieldError>Invalid email.</JokiFieldError>
    </JokiField>

    <JokiField name="website">
      <JokiFieldLabel>Website</JokiFieldLabel>
      <JokiInputGroup data-testid="ssr-group">
        <span>https://</span>
        <JokiInput v-model="website" />
        <JokiInputClear aria-label="Clear website">×</JokiInputClear>
      </JokiInputGroup>
    </JokiField>
  </form>
</template>

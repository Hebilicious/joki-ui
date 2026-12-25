<script setup lang="ts">
import { shallowRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldControl from "../../../src/field/JokiFieldControl.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";

const props = withDefaults(
  defineProps<{
    readonly invalid?: boolean | undefined;
    readonly disabled?: boolean;
    readonly browserMessage?: boolean;
    readonly matchedErrors?: boolean;
    readonly forcedError?: boolean;
    readonly withSecondField?: boolean;
  }>(),
  {
    invalid: undefined,
    disabled: false,
    browserMessage: false,
    matchedErrors: false,
    forcedError: false,
    withSecondField: false,
  },
);

const email = shallowRef("");
const submitted = shallowRef(0);

function setValidEmail(): void {
  email.value = "ada@example.com";
}

function setInvalidEmail(): void {
  email.value = "not-an-email";
}

function onSubmit(): void {
  submitted.value += 1;
}
</script>

<template>
  <form @submit.prevent="onSubmit">
    <JokiField
      data-testid="email-field"
      name="email"
      :invalid="props.invalid"
      :disabled="props.disabled"
    >
      <JokiFieldLabel>Email</JokiFieldLabel>
      <JokiFieldControl
        type="email"
        required
        :value="email"
        @input="email = ($event.target as HTMLInputElement).value"
      />
      <JokiFieldDescription>We never share it.</JokiFieldDescription>
      <template v-if="props.browserMessage">
        <JokiFieldError data-testid="email-error" />
      </template>
      <template v-else-if="props.matchedErrors">
        <JokiFieldError match="valueMissing" data-testid="missing-error">Email is required.</JokiFieldError>
        <JokiFieldError match="typeMismatch" data-testid="format-error">Enter a valid email.</JokiFieldError>
      </template>
      <template v-else-if="props.forcedError">
        <JokiFieldError :match="true" data-testid="forced-error">Server rejected this email.</JokiFieldError>
      </template>
      <template v-else>
        <JokiFieldError data-testid="email-error">Please enter an email.</JokiFieldError>
      </template>
    </JokiField>

    <JokiField v-if="props.withSecondField" name="username">
      <JokiFieldLabel>Username</JokiFieldLabel>
      <JokiFieldControl type="text" required />
      <JokiFieldError data-testid="username-error">Username is required.</JokiFieldError>
    </JokiField>

    <button type="submit">Submit</button>
    <button type="reset">Reset</button>
    <button type="button" @click="setValidEmail">Set valid email</button>
    <button type="button" @click="setInvalidEmail">Set invalid email</button>
    <output data-testid="submitted">{{ submitted }}</output>
  </form>
</template>

<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiInput,
  JokiInputClear,
  JokiInputGroup,
  type InputValueChangeDetails,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly noDigits?: boolean;
    readonly cancelReset?: boolean;
    readonly rejectControlled?: boolean;
    readonly readonlyWebsite?: boolean;
    readonly withClear?: boolean;
  }>(),
  {
    controlled: false,
    noDigits: false,
    cancelReset: false,
    rejectControlled: false,
    readonlyWebsite: false,
    withClear: true,
  },
);

const username = shallowRef("");
const website = shallowRef("");
const contactDisabled = shallowRef(false);
const fieldsetDisabled = shallowRef(false);
const lastAction = shallowRef("");
const helperClicks = shallowRef(0);
const submitted = shallowRef("");

const usernameRef = useTemplateRef<{
  focus: () => void;
  clear: () => boolean;
  setValue: (value: string) => boolean;
  getValue: () => string;
}>("usernameInput");

function onValueChange(field: string, value: string, details: InputValueChangeDetails): void {
  if (props.noDigits && /\d/.test(value)) {
    details.cancel();
    return;
  }
  if (props.cancelReset && details.reason === "reset") {
    details.cancel();
    return;
  }
  lastAction.value = `${field}:${value}:${details.reason}`;
}

function onUpdateUsername(next: string): void {
  if (!props.rejectControlled) username.value = next;
}

function onSubmit(event: Event): void {
  const form = event.target as HTMLFormElement;
  submitted.value = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
}

function setImperative(): void {
  usernameRef.value?.setValue("grace");
}

function clearImperative(): void {
  usernameRef.value?.clear();
}
</script>

<template>
  <form data-testid="input-form" @submit.prevent="onSubmit">
    <JokiField name="username">
      <JokiFieldLabel data-testid="username-label">Username</JokiFieldLabel>
      <JokiInput
        v-if="props.controlled"
        ref="usernameInput"
        :model-value="username"
        required
        minlength="3"
        aria-describedby="extra-hint"
        @update:model-value="onUpdateUsername"
        @value-change="(value, details) => onValueChange('username', value, details)"
      />
      <JokiInput
        v-else
        ref="usernameInput"
        required
        minlength="3"
        aria-describedby="extra-hint"
        @value-change="(value, details) => onValueChange('username', value, details)"
      />
      <span id="extra-hint">Extra hint.</span>
      <JokiFieldDescription>Letters and numbers, at least 3.</JokiFieldDescription>
      <JokiFieldError>Enter at least 3 characters.</JokiFieldError>
    </JokiField>

    <JokiField name="email">
      <JokiFieldLabel data-testid="email-label">Email</JokiFieldLabel>
      <JokiInput
        type="email"
        default-value="ada@example.com"
        @value-change="(value, details) => onValueChange('email', value, details)"
      />
    </JokiField>

    <JokiField name="readonlyNote">
      <JokiFieldLabel>Read-only note</JokiFieldLabel>
      <JokiInput default-value="immutable" readonly />
    </JokiField>

    <fieldset :disabled="fieldsetDisabled">
      <JokiField name="website" :disabled="contactDisabled">
        <JokiFieldLabel>Website</JokiFieldLabel>
        <JokiInputGroup data-testid="website-group">
          <span data-testid="prefix">https://</span>
          <JokiInput
            v-model="website"
            :readonly="props.readonlyWebsite"
            @value-change="(value, details) => onValueChange('website', value, details)"
          />
          <JokiInputClear v-if="props.withClear" aria-label="Clear website">×</JokiInputClear>
          <button type="button" @click="helperClicks += 1">Verify</button>
        </JokiInputGroup>
      </JokiField>
    </fieldset>

    <JokiInputGroup data-testid="plain-group">
      <span data-testid="plain-prefix">@</span>
      <input type="text" aria-label="Handle" value="ada" />
      <JokiInputClear aria-label="Clear handle">×</JokiInputClear>
    </JokiInputGroup>

    <button type="button" @click="contactDisabled = !contactDisabled">Toggle contact</button>
    <button type="button" @click="fieldsetDisabled = !fieldsetDisabled">Toggle fieldset</button>
    <button type="button" @click="website = 'joki.dev'">Set website model</button>
    <button type="button" @click="setImperative">Set imperative</button>
    <button type="button" @click="clearImperative">Clear imperative</button>
    <button type="submit">Save</button>
    <button type="reset">Reset</button>

    <output data-testid="last-action">{{ lastAction }}</output>
    <output data-testid="username-model">{{ username }}</output>
    <output data-testid="website-model">{{ website }}</output>
    <output data-testid="helper-clicks">{{ helperClicks }}</output>
    <output data-testid="submitted">{{ submitted }}</output>
  </form>
</template>

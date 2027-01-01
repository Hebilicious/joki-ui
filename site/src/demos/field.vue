<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiField,
  JokiFieldControl,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiFieldLegend,
  JokiFieldSet,
} from "joki-ui";

const submitted = ref("");
const onSubmit = (event: Event): void => {
  event.preventDefault();
  submitted.value = "Valid form submitted";
};
</script>

<template>
  <form class="jk-stack" @submit="onSubmit">
    <JokiFieldSet style="border: 1px solid var(--line); border-radius: 10px; padding: 14px">
      <JokiFieldLegend style="padding: 0 6px; font-weight: 600">Account</JokiFieldLegend>
      <JokiField name="email" class="jk-stack" style="gap: 6px">
        <JokiFieldLabel style="font-size: 0.85rem; font-weight: 500">Email</JokiFieldLabel>
        <JokiFieldControl type="email" required class="jk-input" placeholder="ada@example.com" />
        <JokiFieldDescription class="jk-muted">Submit empty or invalid text to test Constraint Validation.</JokiFieldDescription>
        <JokiFieldError match="valueMissing" style="color: var(--danger); font-size: 0.8rem">Email is required.</JokiFieldError>
        <JokiFieldError match="typeMismatch" style="color: var(--danger); font-size: 0.8rem">Enter a valid email address.</JokiFieldError>
      </JokiField>
    </JokiFieldSet>
    <div class="jk-row">
      <button type="submit" class="jk-btn jk-btn-primary">Validate &amp; Submit</button>
      <span v-if="submitted" class="jk-code-pill">{{ submitted }}</span>
    </div>
  </form>
</template>

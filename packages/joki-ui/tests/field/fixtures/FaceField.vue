<script setup lang="ts">
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
</script>

<template>
  <form @submit.prevent>
    <JokiField>
      <JokiFieldLabel>Custom</JokiFieldLabel>
      <joki-test-face-input data-testid="face-el" />
      <JokiFieldError data-testid="face-err" />
    </JokiField>
    <button type="submit">Check face</button>
  </form>
</template>

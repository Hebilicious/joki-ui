<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiNumberInput,
  JokiNumberInputDecrement,
  JokiNumberInputIncrement,
  JokiNumberInputControl,
} from "joki-ui";

const count = ref<number | null>(25);
</script>

<template>
  <div class="jk-stack" style="max-width: 240px">
    <JokiNumberInput v-model="count" :min="0" :max="100" :step="5" wheel class="jk-row" style="gap: 6px; flex-wrap: nowrap">
      <JokiNumberInputDecrement class="jk-btn" aria-label="Decrease">−</JokiNumberInputDecrement>
      <JokiNumberInputControl class="jk-input" style="text-align: center" aria-label="Quantity" />
      <JokiNumberInputIncrement class="jk-btn" aria-label="Increase">+</JokiNumberInputIncrement>
    </JokiNumberInput>
    <span class="jk-code-pill">value: {{ count }}</span>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { JokiTextarea } from "../../../src/index.js";

const text = ref<string>();
</script>

<template>
  <JokiTextarea v-model="text" aria-label="Bio" />
  <output data-testid="undef-textarea-value">{{ text ?? "<undefined>" }}</output>
</template>

<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiDateInput } from "joki-ui";

const date = ref<string | null>("2027-01-15");
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiDateInput v-model="date" min="2026-01-01" max="2028-12-31" class="jk-segmented-date" aria-label="Launch date" />
    <span class="jk-code-pill">ISO: {{ date ?? "null" }}</span>
  </div>
</template>

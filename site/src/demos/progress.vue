<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiProgress,
  JokiProgressIndicator,
  JokiProgressLabel,
  JokiProgressTrack,
  JokiProgressValue,
} from "joki-ui";

const value = ref<number | null>(64);
</script>

<template>
  <div class="jk-stack" style="max-width: 340px">
    <JokiProgress :value="value" class="jk-stack" style="gap: 8px">
      <div class="jk-row" style="justify-content: space-between">
        <JokiProgressLabel>Hydration bundle check</JokiProgressLabel>
        <JokiProgressValue class="jk-code-pill" />
      </div>
      <JokiProgressTrack class="jk-track">
        <JokiProgressIndicator class="jk-progress-fill" />
      </JokiProgressTrack>
    </JokiProgress>
    <div class="jk-row">
      <button type="button" class="jk-btn" @click="value = Math.max(0, (value ?? 0) - 20)">−20%</button>
      <button type="button" class="jk-btn jk-btn-primary" @click="value = Math.min(100, (value ?? 0) + 20)">+20%</button>
      <button type="button" class="jk-btn" @click="value = null">Indeterminate</button>
    </div>
  </div>
</template>

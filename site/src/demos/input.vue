<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiInput, JokiInputClear, JokiInputGroup } from "joki-ui";

const host = ref("joki-ui.hebilicious.workers.dev");
</script>

<template>
  <div class="jk-stack" style="max-width: 360px">
    <JokiInputGroup class="jk-row" style="gap: 0; border: 1px solid var(--line-strong); border-radius: 8px; padding: 0 8px; background: var(--surface); flex-wrap: nowrap">
      <span class="jk-muted" style="font-family: var(--font-mono)">https://</span>
      <JokiInput v-model="host" style="border: 0; background: transparent; padding: 8px 6px; flex: 1; outline: none" aria-label="Website" />
      <JokiInputClear class="jk-btn" style="height: 26px; padding: 0 8px" aria-label="Clear">×</JokiInputClear>
    </JokiInputGroup>
    <span class="jk-muted">Press Escape while focused to clear via JokiInputClear.</span>
  </div>
</template>

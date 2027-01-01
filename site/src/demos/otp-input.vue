<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiOtpInput, JokiOtpInputGroup, JokiOtpInputSeparator, JokiOtpInputSlot } from "joki-ui";

const code = ref("42");
const completed = ref("");
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiOtpInput v-model="code" :length="6" aria-label="Verification code" @complete="(v) => (completed = v)">
      <div class="jk-row" style="gap: 8px">
        <JokiOtpInputGroup class="jk-row" style="gap: 6px">
          <JokiOtpInputSlot v-for="i in [0, 1, 2]" :key="i" :index="i" class="jk-btn" style="width: 38px; padding: 0; font-family: var(--font-mono)" />
        </JokiOtpInputGroup>
        <JokiOtpInputSeparator class="jk-muted">—</JokiOtpInputSeparator>
        <JokiOtpInputGroup class="jk-row" style="gap: 6px">
          <JokiOtpInputSlot v-for="i in [3, 4, 5]" :key="i" :index="i" class="jk-btn" style="width: 38px; padding: 0; font-family: var(--font-mono)" />
        </JokiOtpInputGroup>
      </div>
    </JokiOtpInput>
    <span class="jk-code-pill">{{ completed ? `complete: ${completed}` : `code: "${code}"` }}</span>
  </div>
</template>

<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiTextarea } from "joki-ui";

const notes = ref("Type multiple lines — auto-resizes up to 140px.\nPress Cmd/Ctrl+Enter to submit.");
const last = ref("Waiting");
</script>

<template>
  <div class="jk-stack">
    <JokiTextarea
      v-model="notes"
      auto-resize
      submit-on="mod+enter"
      class="jk-input"
      style="max-height: 140px; resize: none"
      aria-label="Notes"
      @submit="(value) => (last = `Submitted ${value.length} chars`)"
    />
    <span class="jk-code-pill">{{ last }}</span>
  </div>
</template>

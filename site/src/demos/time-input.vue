<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiTimeInput } from "joki-ui";

const time = ref<string | null>("14:30");
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiTimeInput v-model="time" granularity="minute" min="08:00" max="20:00" class="jk-segmented-date" aria-label="Meeting time" />
    <span class="jk-code-pill">ISO: {{ time ?? "null" }}</span>
  </div>
</template>

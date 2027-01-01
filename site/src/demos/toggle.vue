<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiToggle, JokiToggleGroup } from "joki-ui";

const muted = ref(false);
const align = ref<string[]>(["left"]);
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiToggle v-model:pressed="muted" class="jk-btn">
      {{ muted ? "Muted (on)" : "Sound on (off)" }}
    </JokiToggle>
    <JokiToggleGroup v-model="align" class="jk-row" aria-label="Text alignment">
      <JokiToggle value="left" class="jk-btn">Left</JokiToggle>
      <JokiToggle value="center" class="jk-btn">Center</JokiToggle>
      <JokiToggle value="right" class="jk-btn">Right</JokiToggle>
    </JokiToggleGroup>
  </div>
</template>

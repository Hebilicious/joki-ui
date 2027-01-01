<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiSegmentedControl,
  JokiSegmentedControlIndicator,
  JokiSegmentedControlItem,
} from "joki-ui";

const view = ref<string | null>("preview");
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiSegmentedControl v-model="view" class="jk-segmented" aria-label="Mode">
      <JokiSegmentedControlIndicator class="jk-segmented-indicator" />
      <JokiSegmentedControlItem value="preview" class="jk-segmented-item">Preview</JokiSegmentedControlItem>
      <JokiSegmentedControlItem value="code" class="jk-segmented-item">Code</JokiSegmentedControlItem>
      <JokiSegmentedControlItem value="aria" class="jk-segmented-item">ARIA</JokiSegmentedControlItem>
    </JokiSegmentedControl>
    <span class="jk-code-pill">mode: {{ view }}</span>
  </div>
</template>

<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiPopover, JokiPopoverContent, JokiPopoverTrigger } from "joki-ui";

const open = ref(false);
</script>

<template>
  <JokiPopover v-model:open="open" :placement="{ side: 'bottom', offset: 8 }">
    <JokiPopoverTrigger class="jk-btn jk-btn-primary">Inspect details</JokiPopoverTrigger>
    <JokiPopoverContent class="jk-panel" aria-label="Release details">
      <div class="jk-stack" style="gap: 8px; max-width: 240px">
        <strong>Top-layer popover</strong>
        <span class="jk-muted">Positioned beside its trigger with automatic flip and viewport clamping.</span>
        <button type="button" class="jk-btn" @click="open = false">Close</button>
      </div>
    </JokiPopoverContent>
  </JokiPopover>
</template>

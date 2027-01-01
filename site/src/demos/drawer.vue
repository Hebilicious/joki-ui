<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiDrawer,
  JokiDrawerClose,
  JokiDrawerContent,
  JokiDrawerDescription,
  JokiDrawerTitle,
  JokiDrawerTrigger,
} from "joki-ui";

const open = ref(false);
</script>

<template>
  <JokiDrawer v-model:open="open" side="right">
    <JokiDrawerTrigger class="jk-btn jk-btn-primary">Open drawer</JokiDrawerTrigger>
    <JokiDrawerContent class="jk-drawer" has-title has-description>
      <JokiDrawerTitle class="jk-dialog-title">Workspace settings</JokiDrawerTitle>
      <JokiDrawerDescription class="jk-dialog-desc">
        Swipe toward the right edge, click the backdrop, or press Escape to close.
      </JokiDrawerDescription>
      <div class="jk-stack">
        <label class="jk-muted">Environment: production</label>
        <JokiDrawerClose class="jk-btn">Close drawer</JokiDrawerClose>
      </div>
    </JokiDrawerContent>
  </JokiDrawer>
</template>

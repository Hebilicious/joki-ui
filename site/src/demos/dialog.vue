<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiDialog,
  JokiDialogClose,
  JokiDialogContent,
  JokiDialogDescription,
  JokiDialogTitle,
  JokiDialogTrigger,
} from "joki-ui";

const open = ref(false);
</script>

<template>
  <JokiDialog v-model:open="open">
    <JokiDialogTrigger class="jk-btn jk-btn-primary">Open dialog</JokiDialogTrigger>
    <JokiDialogContent class="jk-dialog" has-title has-description>
      <JokiDialogTitle class="jk-dialog-title">Deploy release</JokiDialogTitle>
      <JokiDialogDescription class="jk-dialog-desc">
        This dialog uses native <code>&lt;dialog&gt;</code> in the top layer with automatic focus trap and Escape dismissal.
      </JokiDialogDescription>
      <div class="jk-row">
        <JokiDialogClose class="jk-btn jk-btn-primary">Confirm</JokiDialogClose>
        <JokiDialogClose class="jk-btn">Cancel</JokiDialogClose>
      </div>
    </JokiDialogContent>
  </JokiDialog>
</template>

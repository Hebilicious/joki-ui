<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiAlertDialog,
  JokiAlertDialogClose,
  JokiAlertDialogContent,
  JokiAlertDialogDescription,
  JokiAlertDialogTitle,
  JokiAlertDialogTrigger,
} from "joki-ui";

const open = ref(false);
const status = ref("Active project");

const remove = (): void => {
  status.value = "Deleted";
  open.value = false;
};
</script>

<template>
  <div class="jk-row">
    <JokiAlertDialog v-model:open="open">
      <JokiAlertDialogTrigger class="jk-btn jk-btn-danger">Delete project</JokiAlertDialogTrigger>
      <JokiAlertDialogContent class="jk-dialog" has-title has-description>
        <JokiAlertDialogTitle class="jk-dialog-title">Delete this project?</JokiAlertDialogTitle>
        <JokiAlertDialogDescription class="jk-dialog-desc">
          Clicking the backdrop will not close an alert dialog. Focus lands on Cancel first.
        </JokiAlertDialogDescription>
        <div class="jk-row">
          <JokiAlertDialogClose class="jk-btn">Cancel</JokiAlertDialogClose>
          <button type="button" class="jk-btn jk-btn-danger" @click="remove">Delete</button>
        </div>
      </JokiAlertDialogContent>
    </JokiAlertDialog>
    <span class="jk-code-pill">{{ status }}</span>
  </div>
</template>

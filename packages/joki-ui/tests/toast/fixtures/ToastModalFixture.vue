<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiDialog,
  JokiDialogContent,
  JokiDialogTitle,
  JokiDialogTrigger,
  JokiToast,
  JokiToastAction,
  JokiToastClose,
  JokiToastDescription,
  JokiToastRegion,
  JokiToastTitle,
  type Toaster,
} from "../../../src/index.ts";

const props = defineProps<{ readonly toaster: Toaster }>();
const open = shallowRef(false);
</script>

<template>
  <div>
    <JokiDialog v-model:open="open">
      <JokiDialogTrigger>Open modal</JokiDialogTrigger>
      <JokiDialogContent has-title>
        <JokiDialogTitle>Settings</JokiDialogTitle>
        <button type="button" @click="props.toaster('Saved', { action: { label: 'Undo' } })">
          Notify
        </button>
        <JokiToastRegion :toaster="props.toaster" class="toast-region">
          <template #default="{ toast: item }">
            <JokiToast class="toast-card">
              <JokiToastTitle />
              <JokiToastDescription v-if="item.description !== undefined" />
              <JokiToastAction v-if="item.action !== undefined" />
              <JokiToastClose>Dismiss</JokiToastClose>
            </JokiToast>
          </template>
        </JokiToastRegion>
      </JokiDialogContent>
    </JokiDialog>
  </div>
</template>

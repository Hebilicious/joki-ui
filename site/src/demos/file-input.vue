<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiFileInput,
  JokiFileInputDropzone,
  JokiFileInputItem,
  JokiFileInputItemRemove,
  JokiFileInputList,
  JokiFileInputTrigger,
} from "joki-ui";

const files = ref<readonly File[]>([]);
const rejected = ref(0);
</script>

<template>
  <div class="jk-stack">
    <JokiFileInput v-model="files" accept="image/*,.pdf,.txt,.md" multiple :max-files="3" @reject="(r) => (rejected = r.length)">
      <JokiFileInputDropzone v-slot="{ dragging }" class="jk-card" style="border-style: dashed; text-align: center">
        <div class="jk-stack" style="align-items: center; gap: 8px">
          <span class="jk-muted">{{ dragging ? "Release to attach" : "Drop files here or pick up to 3 files" }}</span>
          <JokiFileInputTrigger class="jk-btn jk-btn-primary">Browse files</JokiFileInputTrigger>
        </div>
      </JokiFileInputDropzone>
      <JokiFileInputList v-if="files.length > 0" class="jk-stack" style="margin-top: 8px" aria-label="Attached files">
        <JokiFileInputItem v-for="file in files" :key="file.name" :file="file" class="jk-row" style="justify-content: space-between; padding: 6px 10px; border: 1px solid var(--line); border-radius: 7px">
          <span>{{ file.name }}</span>
          <JokiFileInputItemRemove class="jk-btn" style="height: 26px; padding: 0 8px">×</JokiFileInputItemRemove>
        </JokiFileInputItem>
      </JokiFileInputList>
    </JokiFileInput>
    <span v-if="rejected > 0" class="jk-code-pill">rejected: {{ rejected }}</span>
  </div>
</template>

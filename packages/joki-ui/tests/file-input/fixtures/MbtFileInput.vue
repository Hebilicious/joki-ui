<script setup lang="ts">
import {
  JokiFileInput,
  JokiFileInputDropzone,
  JokiFileInputItem,
  JokiFileInputItemRemove,
  JokiFileInputList,
  JokiFileInputTrigger,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly accept?: string | undefined;
    readonly multiple?: boolean;
    readonly maxFiles?: number | undefined;
    readonly maxSize?: number | undefined;
    readonly disabled?: boolean;
  }>(),
  {
    accept: "image/*,.pdf",
    multiple: true,
    maxFiles: 2,
    maxSize: 100,
    disabled: false,
  },
);
</script>

<template>
  <form>
    <JokiFileInput
      data-testid="mbt-root"
      name="uploads"
      :accept="props.accept"
      :multiple="props.multiple"
      :max-files="props.maxFiles"
      :max-size="props.maxSize"
      :disabled="props.disabled"
    >
      <template #default="{ value }">
        <JokiFileInputDropzone data-testid="mbt-zone" role="group" aria-label="Drop zone">
          <JokiFileInputTrigger>Browse</JokiFileInputTrigger>
        </JokiFileInputDropzone>
        <JokiFileInputList aria-label="Files">
          <JokiFileInputItem v-for="(file, index) in value" :key="`${file.name}-${index}`" :file="file">
            <span>{{ file.name }}</span>
            <JokiFileInputItemRemove>×</JokiFileInputItemRemove>
          </JokiFileInputItem>
        </JokiFileInputList>
      </template>
    </JokiFileInput>
  </form>
</template>

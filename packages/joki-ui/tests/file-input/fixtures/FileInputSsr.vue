<script setup lang="ts">
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiFileInput,
  JokiFileInputDropzone,
  JokiFileInputItem,
  JokiFileInputItemRemove,
  JokiFileInputList,
  JokiFileInputTrigger,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly required?: boolean;
  }>(),
  { required: false },
);
</script>

<template>
  <form aria-label="Upload form">
    <JokiField name="attachments">
      <JokiFieldLabel>Attachments</JokiFieldLabel>
      <JokiFileInput accept="image/*,.pdf" multiple :max-files="3" :required="props.required">
        <template #default="{ value }">
          <JokiFileInputDropzone role="group" aria-label="Attachments drop zone">
            <span>Drop files here</span>
            <JokiFileInputTrigger>Browse files</JokiFileInputTrigger>
          </JokiFileInputDropzone>
          <JokiFileInputList aria-label="Attached files">
            <JokiFileInputItem v-for="(file, index) in value" :key="`${file.name}-${index}`" :file="file">
              <span>{{ file.name }}</span>
              <JokiFileInputItemRemove>×</JokiFileInputItemRemove>
            </JokiFileInputItem>
          </JokiFileInputList>
        </template>
      </JokiFileInput>
      <JokiFieldDescription>Images or PDFs, up to 1 KB.</JokiFieldDescription>
      <JokiFieldError>Add at least one file.</JokiFieldError>
    </JokiField>
    <button type="submit">Send</button>
  </form>
</template>

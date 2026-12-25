<script setup lang="ts">
import {
  JokiFileInput,
  JokiFileInputDropzone,
  JokiFileInputItem,
  JokiFileInputItemRemove,
  JokiFileInputList,
  JokiFileInputTrigger,
  type FileInputValueChangeDetails,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: readonly File[] | undefined;
    readonly multiple?: boolean;
    readonly maxFiles?: number | undefined;
    readonly disabled?: boolean;
    readonly cancelNext?: boolean;
  }>(),
  {
    modelValue: undefined,
    multiple: true,
    maxFiles: 2,
    disabled: false,
    cancelNext: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: File[]];
}>();

function onValueChange(_next: File[], details: FileInputValueChangeDetails): void {
  if (props.cancelNext) details.cancel();
}
</script>

<template>
  <form>
    <JokiFileInput
      data-testid="mbt-root"
      name="uploads"
      accept="image/*,.pdf"
      :model-value="props.modelValue"
      :multiple="props.multiple"
      :max-files="props.maxFiles"
      :max-size="100"
      :disabled="props.disabled"
      @update:model-value="(next) => emit('update:modelValue', next)"
      @value-change="onValueChange"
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

<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import { JokiInput, JokiInputClear, JokiInputGroup } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue: string;
    readonly defaultValue?: string | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
  }>(),
  {
    defaultValue: undefined,
    disabled: false,
    readonly: false,
  },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const lastReason = shallowRef("");
const inputRef = useTemplateRef<{ clear: () => boolean; setValue: (value: string) => boolean }>("input");

defineExpose({
  clear: () => inputRef.value?.clear() ?? false,
  setValue: (value: string) => inputRef.value?.setValue(value) ?? false,
});
</script>

<template>
  <form @submit.prevent>
    <JokiInputGroup data-testid="mbt-group">
      <span data-testid="mbt-prefix">https://</span>
      <JokiInput
        ref="input"
        aria-label="Site"
        name="site"
        :model-value="props.modelValue"
        :default-value="props.defaultValue"
        :disabled="props.disabled"
        :readonly="props.readonly"
        @update:model-value="(value) => emit('update:modelValue', value)"
        @value-change="(_, details) => (lastReason = details.reason)"
      />
      <JokiInputClear aria-label="Clear site">×</JokiInputClear>
    </JokiInputGroup>
    <output data-testid="mbt-reason">{{ lastReason }}</output>
  </form>
</template>

<script setup lang="ts">
import { shallowRef } from "vue";
import JokiTextarea from "../../../src/textarea/JokiTextarea.vue";
import type { TextareaSubmitOn } from "../../../src/textarea/use-joki-textarea.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly modelModifiers?: Readonly<Record<string, boolean>> | undefined;
    readonly submitOn?: TextareaSubmitOn;
    readonly disabled?: boolean;
    readonly autoResize?: boolean;
  }>(),
  {
    modelValue: undefined,
    modelModifiers: undefined,
    submitOn: "none",
    disabled: false,
    autoResize: true,
  },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const submits = shallowRef(0);
</script>

<template>
  <form @submit.prevent="submits += 1">
    <JokiTextarea
      aria-label="Message"
      name="message"
      :model-value="props.modelValue"
      :model-modifiers="props.modelModifiers"
      :submit-on="props.submitOn"
      :disabled="props.disabled"
      :auto-resize="props.autoResize"
      rows="1"
      style="width: 240px; max-height: 120px"
      @update:model-value="(value) => emit('update:modelValue', value)"
    />
  </form>
  <output data-testid="submits">{{ submits }}</output>
</template>

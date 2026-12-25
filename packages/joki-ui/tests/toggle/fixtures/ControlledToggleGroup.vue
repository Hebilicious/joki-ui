<script setup lang="ts">
import { JokiToggle, JokiToggleGroup } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly multiple?: boolean;
    readonly deselectable?: boolean;
  }>(),
  { multiple: false, deselectable: true },
);

const model = defineModel<string[]>({ default: () => [] });
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiToggleGroup
      v-model="model"
      :multiple="props.multiple"
      :deselectable="props.deselectable"
      aria-label="Formatting"
    >
      <JokiToggle value="bold">Bold</JokiToggle>
      <JokiToggle value="italic">Italic</JokiToggle>
      <JokiToggle value="strike" disabled>Strikethrough</JokiToggle>
      <JokiToggle value="underline">Underline</JokiToggle>
    </JokiToggleGroup>
  </div>
</template>

<script setup lang="ts">
import { JokiToolbar, JokiToolbarInput } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly defaultValue?: string | undefined;
  }>(),
  {
    defaultValue: undefined,
  },
);
</script>

<template>
  <JokiToolbar aria-label="Editor">
    <JokiToolbarInput
      as="textarea"
      aria-label="Note"
      :default-value="props.defaultValue"
    />
  </JokiToolbar>
</template>

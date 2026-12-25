<script setup lang="ts">
import { JokiButton } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly focusableWhenDisabled?: boolean;
    readonly onPress?: (() => unknown) | undefined;
  }>(),
  {
    disabled: false,
    focusableWhenDisabled: false,
    onPress: undefined,
  },
);

function handleClick(): unknown {
  return props.onPress?.();
}
</script>

<template>
  <JokiButton
    v-slot="{ error }"
    :disabled="props.disabled"
    :focusable-when-disabled="props.focusableWhenDisabled"
    @click="handleClick"
  >
    Run
    <span data-testid="slot-error">{{ error instanceof Error ? error.message : "" }}</span>
  </JokiButton>
</template>

<script setup lang="ts">
import { JokiButton } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly focusableWhenDisabled?: boolean;
    readonly pendingAnnouncement?: string | undefined;
    readonly onPress?: (() => unknown) | undefined;
  }>(),
  {
    disabled: false,
    focusableWhenDisabled: false,
    pendingAnnouncement: undefined,
    onPress: undefined,
  },
);

function handleClick(): unknown {
  return props.onPress?.();
}
</script>

<template>
  <JokiButton
    v-slot="{ disabled: slotDisabled, pending, error }"
    :disabled="props.disabled"
    :focusable-when-disabled="props.focusableWhenDisabled"
    :pending-announcement="props.pendingAnnouncement"
    @click="handleClick"
  >
    Run
    <span data-testid="slot-error">{{ error instanceof Error ? error.message : "" }}</span>
    <span data-testid="slot-disabled">{{ String(slotDisabled) }}</span>
    <span data-testid="slot-pending">{{ String(pending) }}</span>
  </JokiButton>
</template>

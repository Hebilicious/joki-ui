<script setup lang="ts">
import { useTemplateRef } from "vue";
import { usePresence } from "../../../src/shared/presence.js";

const props = withDefaults(
  defineProps<{
    readonly mode?: "none" | "keyframes" | "transition" | "child-keyframes" | "enter-forwards" | "spinner";
    readonly keepMounted?: boolean;
    readonly onExitComplete?: () => void;
  }>(),
  { mode: "none", keepMounted: false },
);

const open = defineModel<boolean>("open", { default: false });
const panel = useTemplateRef<HTMLElement>("panel");
const presence = usePresence({
  open,
  element: panel,
  ...(props.onExitComplete ? { onExitComplete: props.onExitComplete } : {}),
});
</script>

<template>
  <div class="presence-fixture">
    <button type="button" @click="open = !open">{{ open ? "Close" : "Open" }}</button>
    <div
      v-if="props.keepMounted || presence.present.value"
      ref="panel"
      role="region"
      aria-label="Animated panel"
      :hidden="props.keepMounted ? !presence.present.value : undefined"
      :data-state="presence.state.value"
      :data-presence-status="presence.status.value"
      :class="['presence-panel', `presence-panel--${props.mode}`]"
    >
      <span v-if="props.mode === 'child-keyframes'" class="presence-child">Child exit</span>
      <span v-else-if="props.mode === 'spinner'" class="presence-spinner">Loading</span>
      <span v-else>Panel content</span>
    </div>
  </div>
</template>

<style>
.presence-panel {
  width: 120px;
  height: 60px;
  opacity: 1;
}

@keyframes joki-presence-fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes joki-presence-fade-out {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

@keyframes joki-presence-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.presence-panel--keyframes[data-state="closed"] {
  animation: joki-presence-fade-out 160ms linear forwards;
}

.presence-panel--transition {
  transition: opacity 160ms linear;
}

.presence-panel--transition[data-state="closed"] {
  opacity: 0;
}

.presence-panel--child-keyframes[data-state="closed"] .presence-child {
  display: inline-block;
  animation: joki-presence-fade-out 160ms linear forwards;
}

.presence-panel--enter-forwards[data-state="open"] {
  animation: joki-presence-fade-in 20ms linear forwards;
}

.presence-panel--spinner .presence-spinner {
  display: inline-block;
  animation: joki-presence-spin 400ms linear infinite;
}
</style>

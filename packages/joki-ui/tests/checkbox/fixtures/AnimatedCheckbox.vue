<script setup lang="ts">
import { shallowRef } from "vue";
import JokiCheckbox from "../../../src/checkbox/JokiCheckbox.vue";
import JokiCheckboxIndicator from "../../../src/checkbox/JokiCheckboxIndicator.vue";
import type { CheckedState } from "../../../src/shared/toggle-control.js";

const checked = shallowRef<CheckedState>(true);
</script>

<template>
  <div>
    <label>
      <JokiCheckbox v-model="checked">
        <JokiCheckboxIndicator class="anim-indicator">✓</JokiCheckboxIndicator>
      </JokiCheckbox>
      Animated check
    </label>
  </div>
</template>

<style>
@keyframes joki-checkbox-exit {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

.anim-indicator[data-state="unchecked"] {
  animation: joki-checkbox-exit 3s linear forwards;
}
</style>

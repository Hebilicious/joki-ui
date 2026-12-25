<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import JokiCheckbox from "../../../src/checkbox/JokiCheckbox.vue";
import JokiCheckboxIndicator from "../../../src/checkbox/JokiCheckboxIndicator.vue";
import type { CheckedState } from "../../../src/shared/toggle-control.js";

const emit = defineEmits<{ checkboxClick: [] }>();
const checked = shallowRef<CheckedState>(false);
const checkboxRef = useTemplateRef<{ focus: () => void }>("checkboxRef");
</script>

<template>
  <div>
    <label>
      <JokiCheckbox
        ref="checkboxRef"
        v-model="checked"
        as="span"
        class="custom-checkbox"
        style="display: inline-block; width: 16px; height: 16px"
        title="Custom checkbox"
        @click="emit('checkboxClick')"
      >
        <JokiCheckboxIndicator as="i" keep-mounted class="custom-indicator">✓</JokiCheckboxIndicator>
      </JokiCheckbox>
      <span>Dark mode</span>
    </label>
    <button type="button" @click="checkboxRef?.focus()">Focus checkbox</button>
    <output data-testid="checked-value">{{ String(checked) }}</output>
  </div>
</template>

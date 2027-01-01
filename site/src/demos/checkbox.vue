<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiCheckbox, JokiCheckboxGroup, JokiCheckboxIndicator } from "joki-ui";

const selected = ref<string[]>(["vapor"]);
</script>

<template>
  <JokiCheckboxGroup v-model="selected" :all-values="['vapor', 'nuxt', 'effect']" class="jk-stack" style="max-width: 260px">
    <label class="jk-row" style="cursor: pointer">
      <JokiCheckbox parent class="jk-checkbox" aria-label="All packages">
        <JokiCheckboxIndicator v-slot="{ state }">{{ state === "indeterminate" ? "−" : "✓" }}</JokiCheckboxIndicator>
      </JokiCheckbox>
      <strong>All packages</strong>
    </label>
    <label class="jk-row" style="cursor: pointer; padding-inline-start: 18px">
      <JokiCheckbox value="vapor" class="jk-checkbox"><JokiCheckboxIndicator>✓</JokiCheckboxIndicator></JokiCheckbox>
      <span>joki-ui core</span>
    </label>
    <label class="jk-row" style="cursor: pointer; padding-inline-start: 18px">
      <JokiCheckbox value="nuxt" class="jk-checkbox"><JokiCheckboxIndicator>✓</JokiCheckboxIndicator></JokiCheckbox>
      <span>joki-ui/nuxt</span>
    </label>
    <label class="jk-row" style="cursor: pointer; padding-inline-start: 18px">
      <JokiCheckbox value="effect" class="jk-checkbox"><JokiCheckboxIndicator>✓</JokiCheckboxIndicator></JokiCheckbox>
      <span>joki-ui/effect</span>
    </label>
  </JokiCheckboxGroup>
</template>

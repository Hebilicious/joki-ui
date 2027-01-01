<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiRadio, JokiRadioGroup, JokiRadioIndicator } from "joki-ui";

const strategy = ref<string | null>("css");
</script>

<template>
  <div class="jk-stack" style="max-width: 320px">
    <JokiRadioGroup v-model="strategy" class="jk-stack" aria-label="Placement strategy">
      <JokiRadio value="script" class="jk-radio">
        <JokiRadioIndicator class="jk-radio-dot" />
        <span>Script geometry (universal)</span>
      </JokiRadio>
      <JokiRadio value="css" class="jk-radio">
        <JokiRadioIndicator class="jk-radio-dot" />
        <span>CSS anchor positioning</span>
      </JokiRadio>
    </JokiRadioGroup>
    <span class="jk-code-pill">selected: {{ strategy }}</span>
  </div>
</template>

<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiButton, JokiTooltip, JokiTooltipContent } from "joki-ui";

const runs = ref(0);
const runAsync = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 900));
  runs.value += 1;
};
</script>

<template>
  <div class="jk-row">
    <JokiButton v-slot="{ pending }" class="jk-btn jk-btn-primary" @click="runAsync">
      {{ pending ? "Saving…" : `Run async (${runs})` }}
    </JokiButton>
    <JokiTooltip :open-delay="150">
      <JokiButton disabled focusable-when-disabled class="jk-btn">Archive (disabled)</JokiButton>
      <JokiTooltipContent class="jk-tooltip">Focusable disabled button hosting JokiTooltip</JokiTooltipContent>
    </JokiTooltip>
  </div>
</template>

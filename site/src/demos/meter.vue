<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiMeter,
  JokiMeterIndicator,
  JokiMeterLabel,
  JokiMeterTrack,
  JokiMeterValue,
} from "joki-ui";

const usage = ref(72);
</script>

<template>
  <div class="jk-stack" style="max-width: 340px">
    <JokiMeter :value="usage" :min="0" :max="100" class="jk-stack" style="gap: 8px">
      <div class="jk-row" style="justify-content: space-between">
        <JokiMeterLabel>Edge storage</JokiMeterLabel>
        <JokiMeterValue class="jk-code-pill" />
      </div>
      <JokiMeterTrack class="jk-track">
        <JokiMeterIndicator class="jk-meter-fill" />
      </JokiMeterTrack>
    </JokiMeter>
    <div class="jk-row">
      <button type="button" class="jk-btn" @click="usage = 30">30%</button>
      <button type="button" class="jk-btn" @click="usage = 72">72%</button>
      <button type="button" class="jk-btn" @click="usage = 96">96%</button>
    </div>
  </div>
</template>

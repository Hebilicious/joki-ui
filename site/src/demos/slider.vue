<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiSlider,
  JokiSliderControl,
  JokiSliderRange,
  JokiSliderThumb,
  JokiSliderTrack,
  JokiSliderValue,
} from "joki-ui";

const range = ref<number[]>([20, 75]);
</script>

<template>
  <div class="jk-stack" style="max-width: 340px">
    <JokiSlider v-model="range" :min="0" :max="100" :min-steps-between-thumbs="5">
      <div class="jk-row" style="justify-content: space-between; margin-bottom: 10px">
        <span class="jk-muted">Price range</span>
        <JokiSliderValue class="jk-code-pill" />
      </div>
      <JokiSliderControl style="padding: 8px 0">
        <JokiSliderTrack class="jk-slider-track">
          <JokiSliderRange class="jk-slider-range" />
          <JokiSliderThumb :index="0" class="jk-slider-thumb" aria-label="Minimum" />
          <JokiSliderThumb :index="1" class="jk-slider-thumb" aria-label="Maximum" />
        </JokiSliderTrack>
      </JokiSliderControl>
    </JokiSlider>
  </div>
</template>

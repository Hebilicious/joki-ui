<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiColorPicker,
  JokiColorPickerArea,
  JokiColorPickerAreaThumb,
  JokiColorPickerInput,
  JokiColorPickerSlider,
  JokiColorPickerSliderThumb,
  JokiColorPickerSwatch,
  JokiColorPickerSwatches,
  JokiColorPickerSwatchItem,
} from "joki-ui";

const color = ref("#2ee6a6");
const presets = ["#2ee6a6", "#38e8ff", "#ff9f43", "#ff6370", "#a78bfa"] as const;
</script>

<template>
  <JokiColorPicker v-model="color" space="hsv" format="hex" class="jk-card jk-stack" style="max-width: 300px">
    <JokiColorPickerArea style="position: relative; width: 100%; height: 124px; border-radius: 8px; background: var(--joki-color-picker-area-background); cursor: crosshair">
      <JokiColorPickerAreaThumb style="position: absolute; left: var(--joki-color-picker-area-x); top: var(--joki-color-picker-area-y); width: 16px; height: 16px; transform: translate(-50%, -50%); border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px #000" />
    </JokiColorPickerArea>
    <JokiColorPickerSlider channel="hue" style="position: relative; width: 100%; height: 14px; border-radius: 999px; background: var(--joki-color-picker-slider-background)">
      <JokiColorPickerSliderThumb style="position: absolute; top: 50%; left: var(--joki-color-picker-slider-thumb-position); width: 16px; height: 16px; transform: translate(-50%, -50%); border: 2px solid #fff; border-radius: 50%; background: var(--joki-color-picker-color); box-shadow: 0 0 0 1px #000" />
    </JokiColorPickerSlider>
    <div class="jk-row" style="flex-wrap: nowrap">
      <JokiColorPickerSwatch style="width: 34px; height: 34px; flex: none; border-radius: 7px; border: 1px solid var(--line-strong); background: var(--joki-color-picker-color)" />
      <JokiColorPickerInput class="jk-input" aria-label="Color hex" />
    </div>
    <JokiColorPickerSwatches class="jk-row" aria-label="Color presets">
      <JokiColorPickerSwatchItem
        v-for="preset in presets"
        :key="preset"
        :value="preset"
        style="width: 26px; height: 26px; border-radius: 6px; border: 2px solid var(--line-strong); background: var(--joki-color-picker-color); cursor: pointer"
      />
    </JokiColorPickerSwatches>
  </JokiColorPicker>
</template>

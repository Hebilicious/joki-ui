<script setup lang="ts">
import { ref } from "vue";
import JokiColorPicker from "../../../src/color-picker/JokiColorPicker.vue";
import JokiColorPickerArea from "../../../src/color-picker/JokiColorPickerArea.vue";
import JokiColorPickerAreaThumb from "../../../src/color-picker/JokiColorPickerAreaThumb.vue";
import JokiColorPickerInput from "../../../src/color-picker/JokiColorPickerInput.vue";
import JokiColorPickerSlider from "../../../src/color-picker/JokiColorPickerSlider.vue";
import JokiColorPickerSliderThumb from "../../../src/color-picker/JokiColorPickerSliderThumb.vue";
import JokiColorPickerSwatch from "../../../src/color-picker/JokiColorPickerSwatch.vue";
import JokiColorPickerSwatches from "../../../src/color-picker/JokiColorPickerSwatches.vue";
import JokiColorPickerSwatchItem from "../../../src/color-picker/JokiColorPickerSwatchItem.vue";
import JokiPopover from "../../../src/popover/JokiPopover.vue";
import JokiPopoverContent from "../../../src/popover/JokiPopoverContent.vue";
import JokiPopoverTrigger from "../../../src/popover/JokiPopoverTrigger.vue";

const open = ref(false);
</script>

<template>
  <JokiColorPicker aria-label="Background" default-value="#22c55e">
    <template #default="{ value }">
      <span data-testid="popover-value">{{ value }}</span>
      <JokiPopover v-model:open="open">
        <JokiPopoverTrigger aria-label="Background">
          <JokiColorPickerSwatch class="trigger-swatch" />
        </JokiPopoverTrigger>
        <JokiPopoverContent aria-label="Background picker">
          <JokiColorPickerArea style="width: 160px; height: 160px">
            <JokiColorPickerAreaThumb style="width: 12px; height: 12px" />
          </JokiColorPickerArea>
          <JokiColorPickerSlider channel="hue" style="width: 160px; height: 16px">
            <JokiColorPickerSliderThumb style="width: 10px; height: 10px" />
          </JokiColorPickerSlider>
          <JokiColorPickerInput aria-label="Hex" />
          <JokiColorPickerSwatches aria-label="Presets">
            <JokiColorPickerSwatchItem style="width: 16px; height: 16px" value="#ef4444" />
            <JokiColorPickerSwatchItem style="width: 16px; height: 16px" value="#22c55e" />
            <JokiColorPickerSwatchItem style="width: 16px; height: 16px" value="#3b82f6" />
          </JokiColorPickerSwatches>
        </JokiPopoverContent>
      </JokiPopover>
    </template>
  </JokiColorPicker>
</template>

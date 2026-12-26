<script setup lang="ts">
import JokiColorPicker from "../../../src/color-picker/JokiColorPicker.vue";
import JokiColorPickerArea from "../../../src/color-picker/JokiColorPickerArea.vue";
import JokiColorPickerAreaThumb from "../../../src/color-picker/JokiColorPickerAreaThumb.vue";
import JokiColorPickerInput from "../../../src/color-picker/JokiColorPickerInput.vue";
import JokiColorPickerSlider from "../../../src/color-picker/JokiColorPickerSlider.vue";
import JokiColorPickerSliderThumb from "../../../src/color-picker/JokiColorPickerSliderThumb.vue";
import JokiColorPickerSwatches from "../../../src/color-picker/JokiColorPickerSwatches.vue";
import JokiColorPickerSwatchItem from "../../../src/color-picker/JokiColorPickerSwatchItem.vue";
import type { ColorPickerSpace } from "../../../src/color-picker/color-picker-channels.js";
import type {
  ColorPickerController,
  ColorPickerValueChangeDetails,
  ColorPickerValueCommitDetails,
} from "../../../src/color-picker/color-picker-context.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly space?: ColorPickerSpace | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly cancelChanges?: boolean;
    readonly controller?: ColorPickerController | undefined;
    readonly onUpdateModelValue?: ((value: string) => void) | undefined;
    readonly onCommit?: ((value: string, details: ColorPickerValueCommitDetails) => void) | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    space: "hsv",
    disabled: false,
    readonly: false,
    cancelChanges: false,
    controller: undefined,
    onUpdateModelValue: undefined,
    onCommit: undefined,
  },
);

function handleChange(_value: string, details: ColorPickerValueChangeDetails): void {
  if (props.cancelChanges) details.cancel();
}
</script>

<template>
  <form @submit.prevent>
    <JokiColorPicker
      aria-label="MBT color"
      class="mbt-root"
      name="mbtColor"
      :model-value="props.modelValue"
      :default-value="props.defaultValue"
      :space="props.space"
      :disabled="props.disabled"
      :readonly="props.readonly"
      :controller="props.controller"
      @update:model-value="props.onUpdateModelValue?.($event)"
      @value-change="handleChange"
      @value-commit="(value, details) => props.onCommit?.(value, details)"
    >
      <JokiColorPickerArea class="mbt-area" style="width: 200px; height: 200px">
        <JokiColorPickerAreaThumb class="mbt-area-thumb" style="width: 12px; height: 12px" />
      </JokiColorPickerArea>
      <JokiColorPickerSlider class="mbt-hue-slider" channel="hue" style="width: 200px; height: 20px">
        <JokiColorPickerSliderThumb class="mbt-hue-thumb" style="width: 12px; height: 12px" />
      </JokiColorPickerSlider>
      <JokiColorPickerInput class="mbt-input" aria-label="Color value" />
      <JokiColorPickerSwatches class="mbt-swatches" aria-label="Presets">
        <JokiColorPickerSwatchItem value="#ef4444" />
        <JokiColorPickerSwatchItem value="#22c55e" />
        <JokiColorPickerSwatchItem value="#3b82f6" />
      </JokiColorPickerSwatches>
    </JokiColorPicker>
    <button type="button">Outside</button>
  </form>
</template>

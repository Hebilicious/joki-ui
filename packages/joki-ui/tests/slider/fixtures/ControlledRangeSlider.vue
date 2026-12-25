<script setup lang="ts">
import JokiSlider from "../../../src/slider/JokiSlider.vue";
import JokiSliderRange from "../../../src/slider/JokiSliderRange.vue";
import JokiSliderThumb from "../../../src/slider/JokiSliderThumb.vue";
import JokiSliderTrack from "../../../src/slider/JokiSliderTrack.vue";
import type { SliderValueCommitDetails } from "../../../src/slider/slider-context.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue: number[];
    readonly readonly?: boolean;
    readonly disabled?: boolean;
  }>(),
  { readonly: false, disabled: false },
);

const emit = defineEmits<{
  "update:modelValue": [value: number[]];
  valueCommit: [value: number[], details: SliderValueCommitDetails];
}>();
</script>

<template>
  <div style="padding: 40px;">
    <button type="button">Outside</button>
    <JokiSlider
      class="mbt-root"
      name="range"
      :model-value="props.modelValue"
      :min="0"
      :max="100"
      :step="25"
      :large-step="50"
      :min-steps-between-thumbs="1"
      :readonly="props.readonly"
      :disabled="props.disabled"
      @update:model-value="(next) => emit('update:modelValue', next)"
      @value-commit="(next, details) => emit('valueCommit', next, details)"
    >
      <JokiSliderTrack class="mbt-track" style="width: 200px; height: 20px;">
        <JokiSliderRange class="mbt-range" />
        <JokiSliderThumb :index="0" class="mbt-thumb-0" style="width: 16px; height: 16px;" aria-label="Minimum" />
        <JokiSliderThumb :index="1" class="mbt-thumb-1" style="width: 16px; height: 16px;" aria-label="Maximum" />
      </JokiSliderTrack>
    </JokiSlider>
  </div>
</template>

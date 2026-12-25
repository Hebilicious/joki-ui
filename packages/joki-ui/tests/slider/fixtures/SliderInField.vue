<script setup lang="ts">
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import JokiSlider from "../../../src/slider/JokiSlider.vue";
import JokiSliderRange from "../../../src/slider/JokiSliderRange.vue";
import JokiSliderThumb from "../../../src/slider/JokiSliderThumb.vue";
import JokiSliderTrack from "../../../src/slider/JokiSliderTrack.vue";

const props = withDefaults(
  defineProps<{
    readonly range?: boolean;
    readonly disabled?: boolean;
  }>(),
  { range: false, disabled: false },
);
</script>

<template>
  <form>
    <JokiField :name="props.range ? 'price' : 'brightness'" :disabled="props.disabled">
      <JokiFieldLabel>{{ props.range ? "Price range" : "Brightness" }}</JokiFieldLabel>
      <JokiSlider v-if="!props.range" :default-value="40">
        <JokiSliderTrack style="width: 200px; height: 20px;">
          <JokiSliderRange />
          <JokiSliderThumb style="width: 16px; height: 16px;" />
        </JokiSliderTrack>
      </JokiSlider>
      <JokiSlider v-else :default-value="[20, 80]">
        <JokiSliderTrack style="width: 200px; height: 20px;">
          <JokiSliderRange />
          <JokiSliderThumb :index="0" aria-label="Minimum price" style="width: 16px; height: 16px;" />
          <JokiSliderThumb :index="1" aria-label="Maximum price" style="width: 16px; height: 16px;" />
        </JokiSliderTrack>
      </JokiSlider>
      <JokiFieldDescription>Adjust the level.</JokiFieldDescription>
    </JokiField>
  </form>
</template>

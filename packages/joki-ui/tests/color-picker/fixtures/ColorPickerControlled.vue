<script setup lang="ts">
import { ref } from "vue";
import JokiColorPicker from "../../../src/color-picker/JokiColorPicker.vue";
import JokiColorPickerArea from "../../../src/color-picker/JokiColorPickerArea.vue";
import JokiColorPickerAreaThumb from "../../../src/color-picker/JokiColorPickerAreaThumb.vue";
import JokiColorPickerSlider from "../../../src/color-picker/JokiColorPickerSlider.vue";
import JokiColorPickerSliderThumb from "../../../src/color-picker/JokiColorPickerSliderThumb.vue";

const props = withDefaults(
  defineProps<{
    readonly initialValue?: string;
  }>(),
  {
    initialValue: "#bf8040",
  },
);

const color = ref(props.initialValue);
const commits = ref<string[]>([]);

defineExpose({
  setExternal: (next: string) => {
    color.value = next;
  },
});
</script>

<template>
  <div>
    <JokiColorPicker
      v-model="color"
      aria-label="Controlled color"
      @value-commit="(next, details) => commits.push(`${next}:${details.reason}`)"
    >
      <JokiColorPickerArea style="width: 160px; height: 160px">
        <JokiColorPickerAreaThumb style="width: 12px; height: 12px" />
      </JokiColorPickerArea>
      <JokiColorPickerSlider channel="hue" style="width: 160px; height: 16px">
        <JokiColorPickerSliderThumb style="width: 12px; height: 12px" />
      </JokiColorPickerSlider>
    </JokiColorPicker>
    <button type="button" @click="color = '#00ff00'">Set green</button>
    <output data-testid="controlled-value">{{ color }}</output>
    <output data-testid="controlled-commits">{{ commits.join(",") }}</output>
  </div>
</template>

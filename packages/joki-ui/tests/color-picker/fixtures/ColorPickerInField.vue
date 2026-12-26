<script setup lang="ts">
import JokiColorPicker from "../../../src/color-picker/JokiColorPicker.vue";
import JokiColorPickerArea from "../../../src/color-picker/JokiColorPickerArea.vue";
import JokiColorPickerAreaThumb from "../../../src/color-picker/JokiColorPickerAreaThumb.vue";
import JokiColorPickerSlider from "../../../src/color-picker/JokiColorPickerSlider.vue";
import JokiColorPickerSliderThumb from "../../../src/color-picker/JokiColorPickerSliderThumb.vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly invalid?: boolean | undefined;
    readonly name?: string;
    readonly defaultValue?: string;
  }>(),
  {
    disabled: false,
    invalid: undefined,
    name: "accent",
    defaultValue: "#3b82f6",
  },
);
</script>

<template>
  <form>
    <JokiField :name="props.name" :disabled="props.disabled" :invalid="props.invalid">
      <JokiFieldLabel>Accent color</JokiFieldLabel>
      <JokiFieldDescription>Pick the primary brand color.</JokiFieldDescription>
      <JokiColorPicker :default-value="props.defaultValue">
        <JokiColorPickerArea style="width: 160px; height: 160px">
          <JokiColorPickerAreaThumb style="width: 12px; height: 12px" />
        </JokiColorPickerArea>
        <JokiColorPickerSlider channel="hue" style="width: 160px; height: 16px">
          <JokiColorPickerSliderThumb style="width: 12px; height: 12px" />
        </JokiColorPickerSlider>
      </JokiColorPicker>
      <JokiFieldError>Choose a valid color.</JokiFieldError>
    </JokiField>
  </form>
</template>

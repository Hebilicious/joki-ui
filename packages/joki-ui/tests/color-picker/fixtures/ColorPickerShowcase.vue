<script setup lang="ts">
import { ref } from "vue";
import JokiColorPicker from "../../../src/color-picker/JokiColorPicker.vue";
import JokiColorPickerArea from "../../../src/color-picker/JokiColorPickerArea.vue";
import JokiColorPickerAreaCanvas from "../../../src/color-picker/JokiColorPickerAreaCanvas.vue";
import JokiColorPickerAreaThumb from "../../../src/color-picker/JokiColorPickerAreaThumb.vue";
import JokiColorPickerChannelInput from "../../../src/color-picker/JokiColorPickerChannelInput.vue";
import JokiColorPickerEyeDropper from "../../../src/color-picker/JokiColorPickerEyeDropper.vue";
import JokiColorPickerInput from "../../../src/color-picker/JokiColorPickerInput.vue";
import JokiColorPickerSlider from "../../../src/color-picker/JokiColorPickerSlider.vue";
import JokiColorPickerSliderThumb from "../../../src/color-picker/JokiColorPickerSliderThumb.vue";
import JokiColorPickerSwatch from "../../../src/color-picker/JokiColorPickerSwatch.vue";
import JokiColorPickerSwatches from "../../../src/color-picker/JokiColorPickerSwatches.vue";
import JokiColorPickerSwatchItem from "../../../src/color-picker/JokiColorPickerSwatchItem.vue";
import type { ColorFormat } from "../../../src/color-picker/color-format.js";
import type { ColorGamut } from "../../../src/color-picker/color-gamut.js";
import type { ColorChannel, ColorPickerSpace } from "../../../src/color-picker/color-picker-channels.js";
import type {
  ColorPickerController,
  ColorPickerOrientation,
  ColorPickerValueChangeDetails,
  ColorPickerValueCommitDetails,
} from "../../../src/color-picker/color-picker-context.js";

const DEFAULT_SWATCHES = ["#ef4444", "#22c55e", "#3b82f6", "#f59e0b"] as const;

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly space?: ColorPickerSpace | undefined;
    readonly format?: ColorFormat | undefined;
    readonly gamut?: ColorGamut | false | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly name?: string | undefined;
    readonly orientation?: ColorPickerOrientation;
    readonly showCanvas?: boolean;
    readonly cancelChanges?: boolean;
    readonly controller?: ColorPickerController | undefined;
    readonly inForm?: boolean;
    readonly fieldsetDisabled?: boolean | undefined;
    readonly areaX?: ColorChannel | undefined;
    readonly areaY?: ColorChannel | undefined;
    readonly sliderChannel?: ColorChannel | undefined;
    readonly channelInputChannel?: ColorChannel | undefined;
    readonly swatches?: readonly string[] | undefined;
    readonly sliderOnly?: boolean;
    readonly swatchesOnly?: boolean;
    readonly secondEyeDropper?: boolean;
    readonly dir?: "ltr" | "rtl" | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    space: undefined,
    format: undefined,
    gamut: undefined,
    disabled: false,
    readonly: false,
    name: "color",
    orientation: "horizontal",
    showCanvas: false,
    cancelChanges: false,
    controller: undefined,
    inForm: false,
    fieldsetDisabled: undefined,
    areaX: undefined,
    areaY: undefined,
    sliderChannel: "hue",
    channelInputChannel: "alpha",
    swatches: undefined,
    sliderOnly: false,
    swatchesOnly: false,
    secondEyeDropper: false,
    dir: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const changes = ref<string[]>([]);
const commits = ref<string[]>([]);
const nativeEvents = ref<string[]>([]);
const submitted = ref("");

function onValueChange(value: string, details: ColorPickerValueChangeDetails): void {
  if (props.cancelChanges) details.cancel();
  changes.value = [...changes.value, `${value}:${details.reason}`];
}

function onValueCommit(value: string, details: ColorPickerValueCommitDetails): void {
  commits.value = [...commits.value, `${value}:${details.reason}`];
}

function onSubmit(event: Event): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const entries = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`);
  submitted.value = entries.join("&");
}

function onNativeInput(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.type === "hidden") {
    nativeEvents.value = [...nativeEvents.value, `input:${target.value}`];
  }
}

function onNativeChange(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.type === "hidden") {
    nativeEvents.value = [...nativeEvents.value, `change:${target.value}`];
  }
}
</script>

<template>
  <div :dir="props.dir" @input="onNativeInput" @change="onNativeChange">
    <component :is="props.inForm ? 'form' : 'div'" @submit="onSubmit">
      <component :is="props.fieldsetDisabled !== undefined ? 'fieldset' : 'div'" :disabled="props.fieldsetDisabled">
        <JokiColorPicker
          aria-label="Brand color"
          class="picker-root"
          :model-value="props.modelValue"
          :default-value="props.defaultValue"
          :space="props.space"
          :format="props.format"
          :gamut="props.gamut"
          :disabled="props.disabled"
          :readonly="props.readonly"
          :name="props.name"
          :controller="props.controller"
          @update:model-value="emit('update:modelValue', $event)"
          @value-change="onValueChange"
          @value-commit="onValueCommit"
        >
          <template #default="{ value, outOfGamut }">
            <span data-testid="value">{{ value }}</span>
            <span data-testid="oog">{{ String(outOfGamut) }}</span>

            <template v-if="!props.swatchesOnly">
              <JokiColorPickerArea
                v-if="!props.sliderOnly"
                class="picker-area"
                :x="props.areaX"
                :y="props.areaY"
                style="width: 200px; height: 200px"
              >
                <JokiColorPickerAreaCanvas v-if="props.showCanvas" class="picker-canvas" />
                <JokiColorPickerAreaThumb class="picker-area-thumb" style="width: 16px; height: 16px" />
              </JokiColorPickerArea>

              <JokiColorPickerSlider
                class="picker-slider-primary"
                :channel="props.sliderChannel"
                :orientation="props.orientation"
                :style="props.orientation === 'vertical' ? 'width: 20px; height: 200px' : 'width: 200px; height: 20px'"
              >
                <JokiColorPickerSliderThumb class="picker-slider-thumb-primary" style="width: 12px; height: 12px" />
              </JokiColorPickerSlider>

              <JokiColorPickerSlider
                v-if="!props.sliderOnly"
                class="picker-slider-alpha"
                channel="alpha"
                :orientation="props.orientation"
                :style="props.orientation === 'vertical' ? 'width: 20px; height: 200px' : 'width: 200px; height: 20px'"
              >
                <JokiColorPickerSliderThumb class="picker-slider-thumb-alpha" style="width: 12px; height: 12px" />
              </JokiColorPickerSlider>
            </template>

            <template v-if="!props.sliderOnly && !props.swatchesOnly">
              <JokiColorPickerSwatch class="picker-swatch" />
              <JokiColorPickerInput class="picker-input" aria-label="Color value" />
              <JokiColorPickerChannelInput class="picker-channel-input" :channel="props.channelInputChannel" />
              <JokiColorPickerEyeDropper class="picker-eyedropper">Pick color</JokiColorPickerEyeDropper>
              <JokiColorPickerEyeDropper v-if="props.secondEyeDropper" class="picker-eyedropper-extra">
                Extra picker
              </JokiColorPickerEyeDropper>
            </template>

            <JokiColorPickerSwatches v-if="!props.sliderOnly" class="picker-swatches" aria-label="Preset colors">
              <JokiColorPickerSwatchItem
                v-for="swatch in props.swatches ?? DEFAULT_SWATCHES"
                :key="swatch"
                class="picker-swatch-item"
                :value="swatch"
              />
            </JokiColorPickerSwatches>
          </template>
        </JokiColorPicker>

        <template v-if="props.inForm">
          <button type="submit">Save</button>
          <button type="reset">Reset</button>
        </template>
      </component>
    </component>

    <output data-testid="changes">{{ changes.join(",") }}</output>
    <output data-testid="commits">{{ commits.join(",") }}</output>
    <output data-testid="native-events">{{ nativeEvents.join(",") }}</output>
    <output data-testid="submitted">{{ submitted }}</output>
  </div>
</template>

<style scoped>
.picker-swatch-item {
  width: 16px;
  height: 16px;
}
</style>

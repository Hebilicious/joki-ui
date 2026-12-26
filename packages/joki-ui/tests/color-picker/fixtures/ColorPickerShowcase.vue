<script setup lang="ts">
import { ref } from "vue";
import JokiColorPicker from "../../../src/color-picker/JokiColorPicker.vue";
import JokiColorPickerArea from "../../../src/color-picker/JokiColorPickerArea.vue";
import JokiColorPickerAreaCanvas from "../../../src/color-picker/JokiColorPickerAreaCanvas.vue";
import JokiColorPickerAreaThumb from "../../../src/color-picker/JokiColorPickerAreaThumb.vue";
import JokiColorPickerSlider from "../../../src/color-picker/JokiColorPickerSlider.vue";
import JokiColorPickerSliderThumb from "../../../src/color-picker/JokiColorPickerSliderThumb.vue";
import type { ColorFormat } from "../../../src/color-picker/color-format.js";
import type { ColorGamut } from "../../../src/color-picker/color-gamut.js";
import type { ColorChannel, ColorPickerSpace } from "../../../src/color-picker/color-picker-channels.js";
import type {
  ColorPickerController,
  ColorPickerOrientation,
  ColorPickerValueChangeDetails,
  ColorPickerValueCommitDetails,
} from "../../../src/color-picker/color-picker-context.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly space?: ColorPickerSpace | undefined;
    readonly format?: ColorFormat | undefined;
    readonly gamut?: ColorGamut | false | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly orientation?: ColorPickerOrientation;
    readonly showCanvas?: boolean;
    readonly cancelChanges?: boolean;
    readonly controller?: ColorPickerController | undefined;
    readonly inForm?: boolean;
    readonly fieldsetDisabled?: boolean | undefined;
    readonly areaX?: ColorChannel | undefined;
    readonly areaY?: ColorChannel | undefined;
    readonly sliderChannel?: ColorChannel | undefined;
    readonly sliderOnly?: boolean;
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
    required: false,
    name: "color",
    form: undefined,
    orientation: "horizontal",
    showCanvas: false,
    cancelChanges: false,
    controller: undefined,
    inForm: false,
    fieldsetDisabled: undefined,
    areaX: undefined,
    areaY: undefined,
    sliderChannel: "hue",
    sliderOnly: false,
    dir: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
  valueChange: [value: string, details: ColorPickerValueChangeDetails];
  valueCommit: [value: string, details: ColorPickerValueCommitDetails];
}>();

const pickerRef = ref<InstanceType<typeof JokiColorPicker> | null>(null);
const changes = ref<string[]>([]);
const commits = ref<string[]>([]);
const nativeEvents = ref<string[]>([]);
const submitted = ref("");

function onValueChange(value: string, details: ColorPickerValueChangeDetails): void {
  if (props.cancelChanges) details.cancel();
  changes.value = [...changes.value, `${value}:${details.reason}`];
  emit("valueChange", value, details);
}

function onValueCommit(value: string, details: ColorPickerValueCommitDetails): void {
  commits.value = [...commits.value, `${value}:${details.reason}`];
  emit("valueCommit", value, details);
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

defineExpose({
  focus: () => pickerRef.value?.focus(),
  getValue: () => pickerRef.value?.getValue() ?? "",
  setValue: (next: string) => pickerRef.value?.setValue(next) ?? false,
});
</script>

<template>
  <div :dir="props.dir" @input="onNativeInput" @change="onNativeChange">
    <component :is="props.inForm ? 'form' : 'div'" @submit="onSubmit">
      <component :is="props.fieldsetDisabled !== undefined ? 'fieldset' : 'div'" :disabled="props.fieldsetDisabled">
        <JokiColorPicker
          ref="pickerRef"
          aria-label="Brand color"
          class="picker-root"
          :model-value="props.modelValue"
          :default-value="props.defaultValue"
          :space="props.space"
          :format="props.format"
          :gamut="props.gamut"
          :disabled="props.disabled"
          :readonly="props.readonly"
          :required="props.required"
          :name="props.name"
          :form="props.form"
          :controller="props.controller"
          @update:model-value="(next) => emit('update:modelValue', next)"
          @value-change="onValueChange"
          @value-commit="onValueCommit"
        >
          <template #default="{ value, outOfGamut }">
            <span data-testid="value">{{ value }}</span>
            <span data-testid="oog">{{ String(outOfGamut) }}</span>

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

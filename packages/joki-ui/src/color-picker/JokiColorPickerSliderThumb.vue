<script setup lang="ts">
import { computed, inject, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import type { Color } from "./color-convert.js";
import type { ColorChannel, ColorPickerSpace } from "./color-picker-channels.js";
import {
  COLOR_PICKER,
  COLOR_PICKER_SLIDER,
  type ColorPickerOrientation,
} from "./color-picker-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: {
    readonly value: string;
    readonly color: Color;
    readonly space: ColorPickerSpace;
    readonly disabled: boolean;
    readonly readonly: boolean;
    readonly required: boolean;
    readonly outOfGamut: boolean;
    readonly channel: ColorChannel;
    readonly channelValue: number;
    readonly orientation: ColorPickerOrientation;
  }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly channel?: ColorChannel | undefined;
    readonly orientation?: ColorPickerOrientation | undefined;
    readonly as?: string;
  }>(),
  {
    channel: undefined,
    orientation: undefined,
    as: "div",
  },
);

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerSliderThumb", "JokiColorPicker");
const slider = inject(COLOR_PICKER_SLIDER, null);

const resolvedChannel = computed(() => props.channel ?? slider?.channel());
const resolvedOrientation = computed<ColorPickerOrientation>(
  () => props.orientation ?? slider?.orientation() ?? "horizontal",
);

const definedAttrs = computed(() => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined) result[key] = value;
  }
  return result;
});

const sliderState = computed(() => picker.sliderState(resolvedChannel.value, resolvedOrientation.value));
const bindings = computed(() =>
  mergeProps(picker.sliderThumbAttrs(resolvedChannel.value, resolvedOrientation.value), definedAttrs.value),
);
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot
      :value="sliderState.value"
      :color="sliderState.color"
      :space="sliderState.space"
      :disabled="sliderState.disabled"
      :readonly="sliderState.readonly"
      :required="sliderState.required"
      :out-of-gamut="sliderState.outOfGamut"
      :channel="sliderState.channel"
      :channel-value="sliderState.channelValue"
      :orientation="sliderState.orientation"
    />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import type { ColorChannel } from "./color-picker-channels.js";
import {
  COLOR_PICKER,
  COLOR_PICKER_SLIDER,
  definedAttrs,
  type ColorPickerOrientation,
  type ColorPickerSliderState,
} from "./color-picker-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{ default?(props: ColorPickerSliderState): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly channel?: ColorChannel | undefined;
    readonly orientation?: ColorPickerOrientation | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    channel: undefined,
    orientation: "horizontal",
    as: "div",
  },
);

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerSlider", "JokiColorPicker");

const resolvedOrientation = computed<ColorPickerOrientation>(() =>
  props.orientation === "vertical" ? "vertical" : "horizontal",
);

provideFamily(COLOR_PICKER_SLIDER, {
  channel: () => props.channel,
  orientation: () => resolvedOrientation.value,
});

const sliderState = computed(() => picker.sliderState(props.channel, resolvedOrientation.value));
const bindings = computed(() =>
  mergeProps(picker.sliderAttrs(props.channel, resolvedOrientation.value), definedAttrs(attrs)),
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

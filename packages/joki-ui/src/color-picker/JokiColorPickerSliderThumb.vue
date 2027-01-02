<script setup lang="ts">
import { computed, inject, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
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

const sliderState = computed(() => picker.sliderState(resolvedChannel.value, resolvedOrientation.value));
const bindings = computed(() =>
  mergeProps(picker.sliderThumbAttrs(resolvedChannel.value, resolvedOrientation.value), definedAttrs(attrs)),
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

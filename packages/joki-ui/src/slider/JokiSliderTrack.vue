<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { SLIDER } from "./slider-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { SliderOrientation, SliderValue } from "./slider-values.js";

defineSlots<{
  default?: (props: {
      value: SliderValue;
      disabled: boolean;
      readonly: boolean;
      required: boolean;
      dragging: boolean;
      orientation: SliderOrientation;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const attrs = useAttrs();
const track = useTemplateRef<HTMLElement>("track");
const slider = useFamily(SLIDER, "JokiSliderTrack", "JokiSlider");

const bindings = computed(() => mergeProps(slider.track(), attrs));

onMounted(() => {
  slider.registerTrack(track.value);
});
onBeforeUnmount(() => {
  slider.registerTrack(null);
});
</script>

<template>
  <component :is="props.as" ref="track" v-bind="bindings">
    <slot
      :value="slider.value()"
      :disabled="slider.disabled()"
      :readonly="slider.readonly()"
      :required="slider.required()"
      :dragging="slider.dragging()"
      :orientation="slider.orientation()"
    />
  </component>
</template>

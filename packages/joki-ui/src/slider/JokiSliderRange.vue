<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { SLIDER } from "./slider-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const attrs = useAttrs();
const slider = useFamily(SLIDER, "JokiSliderRange", "JokiSlider");

const bindings = computed(() => mergeProps(slider.rangeAttrs(), attrs));
</script>

<template>
  <component :is="props.as" v-bind="bindings">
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

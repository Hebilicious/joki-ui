<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { SLIDER } from "./slider-context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import type { SliderOrientation, SliderValue } from "./slider-values.js";

defineSlots<{
  default?: (props: {
      value: SliderValue;
      text: string;
      disabled: boolean;
      readonly: boolean;
      required: boolean;
      dragging: boolean;
      orientation: SliderOrientation;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "output" });
const attrs = useAttrs();
const slider = useFamily(SLIDER, "JokiSliderValue", "JokiSlider");

const bindings = computed(() =>
  mergeProps(
    {
      role: isTag(props.as, "output") ? undefined : "status",
      ...slider.valueAttrs(),
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot
      :value="slider.value()"
      :text="slider.formattedValue()"
      :disabled="slider.disabled()"
      :readonly="slider.readonly()"
      :required="slider.required()"
      :dragging="slider.dragging()"
      :orientation="slider.orientation()"
    >
      {{ slider.formattedValue() }}
    </slot>
  </component>
</template>

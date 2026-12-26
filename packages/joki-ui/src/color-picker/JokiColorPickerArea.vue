<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import type { Color } from "./color-convert.js";
import type { ColorChannel, ColorPickerSpace } from "./color-picker-channels.js";
import { COLOR_PICKER, COLOR_PICKER_AREA } from "./color-picker-context.js";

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
  }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly x?: ColorChannel | undefined;
    readonly y?: ColorChannel | undefined;
    readonly as?: string;
  }>(),
  {
    x: undefined,
    y: undefined,
    as: "div",
  },
);

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerArea", "JokiColorPicker");

provideFamily(COLOR_PICKER_AREA, {
  x: () => props.x,
  y: () => props.y,
});

const definedAttrs = computed(() => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined) result[key] = value;
  }
  return result;
});

const bindings = computed(() => mergeProps(picker.areaAttrs(props.x, props.y), definedAttrs.value));
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot
      :value="picker.state().value"
      :color="picker.state().color"
      :space="picker.state().space"
      :disabled="picker.state().disabled"
      :readonly="picker.state().readonly"
      :required="picker.state().required"
      :out-of-gamut="picker.state().outOfGamut"
    />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import type { ColorChannel } from "./color-picker-channels.js";
import { COLOR_PICKER, COLOR_PICKER_AREA, definedAttrs, type ColorPickerState } from "./color-picker-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{ default?(props: ColorPickerState): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly x?: ColorChannel | undefined;
    readonly y?: ColorChannel | undefined;
    readonly as?: PolymorphicAs | undefined;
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

const bindings = computed(() => mergeProps(picker.areaAttrs(props.x, props.y), definedAttrs(attrs)));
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

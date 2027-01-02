<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { COLOR_PICKER, definedAttrs, type ColorPickerState } from "./color-picker-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{ default?(props: ColorPickerState): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "div",
  },
);

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerSwatch", "JokiColorPicker");

const bindings = computed(() => mergeProps(picker.swatchAttrs(), definedAttrs(attrs)));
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

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { COLOR_PICKER, definedAttrs, type ColorPickerState } from "./color-picker-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{ default?(props: ColorPickerState): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "button",
  },
);

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerEyeDropper", "JokiColorPicker");
const [button, vEl] = usePolymorphicElement();
const source = Symbol("joki-color-picker-eyedropper");

onMounted(() => {
  picker.detectEyeDropper(button.value);
});

onBeforeUnmount(() => {
  picker.cancelEyeDropper(source);
});

const bindings = computed(() => picker.eyeDropperAttrs(props.as, source, definedAttrs(attrs), button.value));
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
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

<script setup lang="ts">
import { mergeProps, useAttrs, useTemplateRef } from "vue";
import { useJokiRadioItem } from "../radio/use-joki-radio-group.js";
import { useFamily } from "../shared/context.js";
import { SEGMENTED_CONTROL } from "./segmented-control-context.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      checked: boolean;
      disabled: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly value: string;
    readonly disabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { disabled: false, as: "button" },
);

const attrs = useAttrs();
const segmented = useFamily(SEGMENTED_CONTROL, "JokiSegmentedControlItem", "JokiSegmentedControl");
const [control, vEl] = usePolymorphicElement();
const input = useTemplateRef<HTMLInputElement>("input");

const { item, isChecked, isDisabled } = useJokiRadioItem(segmented, {
  value: () => props.value,
  disabled: () => props.disabled,
  as: () => props.as,
  control,
  input,
  labelPrefix: "joki-segmented-label",
});

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="mergeProps(segmented.item(item), attrs)">
    <slot :checked="isChecked()" :disabled="isDisabled()" />
  </component>
  <input ref="input" v-bind="segmented.input(item)" />
</template>

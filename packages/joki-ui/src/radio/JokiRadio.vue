<script setup lang="ts">
import { mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { RADIO_GROUP, RADIO_ITEM } from "./radio-context.js";
import { useJokiRadioItem } from "./use-joki-radio-group.js";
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
const group = useFamily(RADIO_GROUP, "JokiRadio", "JokiRadioGroup");
const [control, vEl] = usePolymorphicElement();
const input = useTemplateRef<HTMLInputElement>("input");

const { item, isChecked, isDisabled } = useJokiRadioItem(group, {
  value: () => props.value,
  disabled: () => props.disabled,
  as: () => props.as,
  control,
  input,
  labelPrefix: "joki-radio-label",
});

provideFamily(RADIO_ITEM, {
  checked: isChecked,
  indicator: () => group.indicator(() => props.value, () => props.disabled),
});

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="mergeProps(group.radio(item), attrs)">
    <slot :checked="isChecked()" :disabled="isDisabled()" />
  </component>
  <input ref="input" v-bind="group.input(item)" />
</template>

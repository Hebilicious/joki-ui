<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, type PolymorphicAs } from "../shared/polymorphic.js";
import {
  DATE_PICKER,
  type DatePickerPresetState,
  type DatePickerValue,
} from "./date-picker-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: DatePickerPresetState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly value: DatePickerValue;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const picker = useFamily(DATE_PICKER, "JokiDatePickerPreset", "JokiDatePicker");

const state = computed(() => picker.presetState(props.value));
const bindings = computed(() => {
  const current = state.value;
  return buildActionBindings({
    as: props.as,
    disabled: current.disabled,
    attrs,
    extra: {
      "aria-pressed": String(current.selected),
      "data-state": current.selected ? "checked" : "unchecked",
      "data-disabled": current.disabled ? "" : undefined,
    },
    onPress: (event) => picker.onPresetClick(props.value, event),
  });
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :selected="state.selected" :disabled="state.disabled" />
  </component>
</template>

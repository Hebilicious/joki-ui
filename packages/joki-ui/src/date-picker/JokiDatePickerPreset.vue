<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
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
    readonly as?: string;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const picker = useFamily(DATE_PICKER, "JokiDatePickerPreset", "JokiDatePicker");

const state = computed(() => picker.presetState(props.value));
const bindings = computed(() => {
  const current = state.value;
  const isButton = props.as.toLowerCase() === "button";
  const base: Record<string, unknown> = {
    type: isButton ? "button" : undefined,
    role: isButton ? undefined : "button",
    tabindex: isButton ? undefined : current.disabled ? -1 : 0,
    disabled: isButton && current.disabled ? "" : undefined,
    "aria-disabled": !isButton && current.disabled ? "true" : undefined,
    "aria-pressed": String(current.selected),
    "data-state": current.selected ? "selected" : "unselected",
    "data-disabled": current.disabled ? "" : undefined,
    onClick: (event: MouseEvent) => {
      if (current.disabled) {
        event.preventDefault();
        return;
      }
      callEventHandler(attrs.onClick, event);
      if (event.defaultPrevented) return;
      picker.onPresetClick(props.value, event);
    },
  };
  return mergeProps(base, omitAttrs(attrs, ["onClick"]));
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :selected="state.selected" :disabled="state.disabled" />
  </component>
</template>

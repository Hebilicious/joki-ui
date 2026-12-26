<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { DATE_PICKER, type DatePickerClearState } from "./date-picker-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: DatePickerClearState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const picker = useFamily(DATE_PICKER, "JokiDatePickerClear", "JokiDatePicker");

const state = computed(() => picker.clearState.value);
const bindings = computed(() => {
  const current = state.value;
  const isButton = props.as.toLowerCase() === "button";
  const base: Record<string, unknown> = {
    type: isButton ? "button" : undefined,
    role: isButton ? undefined : "button",
    tabindex: isButton ? undefined : current.disabled ? -1 : 0,
    disabled: isButton && current.disabled ? "" : undefined,
    "aria-disabled": !isButton && current.disabled ? "true" : undefined,
    "data-state": current.empty ? "empty" : "filled",
    "data-empty": current.empty ? "" : undefined,
    "data-disabled": current.disabled ? "" : undefined,
    onClick: (event: MouseEvent) => {
      if (current.disabled) {
        event.preventDefault();
        return;
      }
      callEventHandler(attrs.onClick, event);
      if (event.defaultPrevented) return;
      picker.onClearClick(event);
    },
  };
  return mergeProps(base, omitAttrs(attrs, ["onClick"]));
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :empty="state.empty" :disabled="state.disabled" />
  </component>
</template>

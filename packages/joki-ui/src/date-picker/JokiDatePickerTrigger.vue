<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { DATE_PICKER, type DatePickerTriggerState } from "./date-picker-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: DatePickerTriggerState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const picker = useFamily(DATE_PICKER, "JokiDatePickerTrigger", "JokiDatePicker");
const element = useTemplateRef<HTMLElement>("trigger");

const state = computed<DatePickerTriggerState>(() => ({
  open: picker.open.value,
  disabled: picker.state.value.disabled,
}));

const bindings = computed(() => {
  const current = state.value;
  const isButton = props.as.toLowerCase() === "button";
  const base: Record<string, unknown> = {
    id: picker.elements.triggerId,
    type: isButton ? "button" : undefined,
    role: isButton ? undefined : "button",
    tabindex: isButton ? undefined : current.disabled ? -1 : 0,
    "aria-haspopup": "dialog",
    "aria-expanded": current.open,
    "aria-controls": picker.elements.panelId,
    "aria-label": picker.triggerLabel.value,
    disabled: isButton && current.disabled ? "" : undefined,
    "aria-disabled": !isButton && current.disabled ? "true" : undefined,
    "data-state": current.open ? "open" : "closed",
    "data-disabled": current.disabled ? "" : undefined,
    onClick: (event: MouseEvent) => {
      if (current.disabled) {
        event.preventDefault();
        return;
      }
      callEventHandler(attrs.onClick, event);
      if (event.defaultPrevented) return;
      picker.onTriggerClick(event);
    },
  };
  return mergeProps(base, omitAttrs(attrs, ["onClick"]));
});

onMounted(() => {
  picker.registerTrigger(element.value);
});

onBeforeUnmount(() => {
  picker.registerTrigger(null);
});

defineExpose({ focus: () => element.value?.focus() });
</script>

<template>
  <component :is="props.as" ref="trigger" v-bind="bindings">
    <slot :open="state.open" :disabled="state.disabled">
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        aria-hidden="true"
      >
        <rect x="2" y="3" width="12" height="11" rx="1.5" />
        <path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" />
      </svg>
    </slot>
  </component>
</template>

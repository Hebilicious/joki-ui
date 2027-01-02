<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { usePolymorphicElement, buildActionBindings, type PolymorphicAs } from "../shared/polymorphic.js";
import { DATE_PICKER, type DatePickerTriggerState } from "./date-picker-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: DatePickerTriggerState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const picker = useFamily(DATE_PICKER, "JokiDatePickerTrigger", "JokiDatePicker");
const [element, vEl] = usePolymorphicElement();

const state = computed<DatePickerTriggerState>(() => ({
  open: picker.open.value,
  disabled: picker.state.value.disabled,
}));

const bindings = computed(() => {
  const current = state.value;
  return buildActionBindings({
    as: props.as,
    element: element.value,
    disabled: current.disabled,
    attrs,
    extra: {
      id: picker.elements.triggerId,
      "aria-haspopup": "dialog",
      "aria-expanded": current.open,
      "aria-controls": picker.elements.panelId,
      "aria-label": picker.triggerLabel.value,
      "data-state": current.open ? "open" : "closed",
      "data-disabled": current.disabled ? "" : undefined,
    },
    onPress: (event) => picker.onTriggerClick(event),
  });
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
  <component :is="props.as" v-el v-bind="bindings">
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

<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, type PolymorphicAs } from "../shared/polymorphic.js";
import { DATE_PICKER, type DatePickerClearState } from "./date-picker-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: DatePickerClearState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "button" },
);

const attrs = useAttrs();
const picker = useFamily(DATE_PICKER, "JokiDatePickerClear", "JokiDatePicker");

const state = computed(() => picker.clearState.value);
const bindings = computed(() => {
  const current = state.value;
  return buildActionBindings({
    as: props.as,
    disabled: current.disabled,
    attrs,
    extra: {
      "data-state": current.empty ? "empty" : "filled",
      "data-disabled": current.disabled ? "" : undefined,
    },
    onPress: (event) => picker.onClearClick(event),
  });
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :empty="state.empty" :disabled="state.disabled" />
  </component>
</template>

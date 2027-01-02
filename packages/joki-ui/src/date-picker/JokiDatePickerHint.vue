<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { DATE_PICKER, type DatePickerHintState } from "./date-picker-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: DatePickerHintState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "span" },
);

const attrs = useAttrs();
const picker = useFamily(DATE_PICKER, "JokiDatePickerHint", "JokiDatePicker");

const resolvedId = computed(() =>
  typeof attrs.id === "string" && attrs.id.length > 0 ? attrs.id : picker.hintId,
);

let unregister: (() => void) | undefined;
onMounted(() => {
  unregister = picker.registerHint(resolvedId.value);
});
onBeforeUnmount(() => {
  unregister?.();
});

const state = computed(() => picker.hintState.value);
const bindings = computed(() => mergeProps({ id: resolvedId.value }, attrs));
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :placeholder="state.placeholder" :example="state.example">{{ state.placeholder }}</slot>
  </component>
</template>

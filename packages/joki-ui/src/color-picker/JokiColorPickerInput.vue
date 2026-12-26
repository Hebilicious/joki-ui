<script setup lang="ts">
import { computed, mergeProps, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { COLOR_PICKER, definedAttrs } from "./color-picker-context.js";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerInput", "JokiColorPicker");
const input = useTemplateRef<HTMLInputElement>("input");
const initialValue = picker.inputValue();

onMounted(() => {
  const el = input.value;
  if (el !== null) picker.adoptInputText(el);
});

watch(
  () => picker.inputValue(),
  (next) => {
    const el = input.value;
    if (el !== null && el.value !== next) {
      el.value = next;
    }
  },
  { flush: "sync" },
);

const bindings = computed(() =>
  mergeProps({ "^value": initialValue }, picker.inputAttrs(), definedAttrs(attrs)),
);
</script>

<template>
  <input ref="input" v-bind="bindings" />
</template>

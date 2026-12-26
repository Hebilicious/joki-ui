<script setup lang="ts">
import { computed, mergeProps, onMounted, onScopeDispose, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { COLOR_PICKER, definedAttrs } from "./color-picker-context.js";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerInput", "JokiColorPicker");
const input = useTemplateRef<HTMLInputElement>("input");
const initialValue = picker.inputValue();

function syncValue(): void {
  const el = input.value;
  const next = picker.inputValue();
  if (el !== null && el.value !== next) {
    el.value = next;
  }
}

onMounted(() => {
  const el = input.value;
  if (el !== null) picker.adoptInputText(el);
});

onScopeDispose(picker.registerReconcile(syncValue));

watch(() => picker.inputValue(), syncValue, { flush: "sync" });

const bindings = computed(() =>
  mergeProps({ "^value": initialValue }, picker.inputAttrs(), definedAttrs(attrs)),
);
</script>

<template>
  <input ref="input" v-bind="bindings" />
</template>

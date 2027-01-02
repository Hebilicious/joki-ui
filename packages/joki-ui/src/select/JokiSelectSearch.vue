<script setup lang="ts">
import { onMounted, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { createReconciler, useControllable } from "../shared/controllable.js";
import { SELECT } from "./select-context.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
  }>(),
  { modelValue: undefined, defaultValue: undefined },
);
const emit = defineEmits<{ "update:modelValue": [value: string] }>();

const inputEl = useTemplateRef<HTMLInputElement>("inputEl");
const query = useControllable<string>({
  value: () => props.modelValue,
  defaultValue: () => props.defaultValue ?? "",
  onUpdate: (next) => emit("update:modelValue", next),
});
const select = useFamily(SELECT, "JokiSelectSearch", "JokiSelect");
const reconciler = createReconciler();

let composing = false;

function reconcileInput(): void {
  if (composing) return;
  const el = inputEl.value;
  if (el !== null && el.value !== query.value.value) {
    el.value = query.value.value;
  }
}

onMounted(() => {
  const el = inputEl.value;
  if (el !== null && el.value !== el.defaultValue && el.value !== query.value.value) {
    query.set(el.value);
    if (query.isControlled()) reconciler.schedule(reconcileInput);
  }
});

function update(event: Event): void {
  if (!(event.target instanceof HTMLInputElement)) return;
  query.set(event.target.value);
  if (query.isControlled()) reconciler.schedule(reconcileInput);
}

function onCompositionStart(): void {
  composing = true;
}

function onCompositionEnd(event: CompositionEvent): void {
  composing = false;
  if (event.target instanceof HTMLInputElement && query.isControlled()) {
    query.set(event.target.value);
    reconciler.schedule(reconcileInput);
  }
}
</script>

<template>
  <input
    ref="inputEl"
    type="search"
    :value="query.value.value"
    v-bind="select.search"
    @input="update"
    @compositionstart="onCompositionStart"
    @compositionend="onCompositionEnd"
  />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { createReconciler, useControllable } from "../shared/controllable.js";
import { COMMAND } from "./command-context.js";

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
const command = useFamily(COMMAND, "JokiCommandInput", "JokiCommand");
const reconciler = createReconciler();

let composing = false;

function reconcileInput(): void {
  if (composing) return;
  const el = inputEl.value;
  if (el !== null && el.value !== query.value.value) {
    el.value = query.value.value;
  }
}

const disconnect = command.connectInput({
  getQuery: () => query.value.value,
  setQuery: (next) => {
    query.set(next);
    if (query.isControlled()) reconciler.schedule(reconcileInput);
  },
  focus: () => inputEl.value?.focus(),
});
onBeforeUnmount(disconnect);

onMounted(() => {
  const el = inputEl.value;
  if (el !== null && el.value !== el.defaultValue && el.value !== query.value.value) {
    query.set(el.value);
    if (query.isControlled()) reconciler.schedule(reconcileInput);
  }
});

const bindings = computed(() => command.input());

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
    type="text"
    :value="query.value.value"
    v-bind="bindings"
    @input="update"
    @compositionstart="onCompositionStart"
    @compositionend="onCompositionEnd"
  />
</template>

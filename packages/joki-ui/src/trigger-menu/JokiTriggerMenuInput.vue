<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { useFamily } from "../shared/context.js";
import { createReconciler } from "../shared/controllable.js";
import type { TextField } from "./caret.js";
import { TRIGGER_MENU } from "./trigger-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: "textarea" | "input" | undefined;
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly name?: string | undefined;
  }>(),
  {
    as: "textarea",
    modelValue: undefined,
    defaultValue: undefined,
    disabled: false,
    name: undefined,
  },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const attrs = useAttrs();
const menu = useFamily(TRIGGER_MENU, "JokiTriggerMenuInput", "JokiTriggerMenu");
const field = useFieldControl();
const inputControl = useTemplateRef<HTMLInputElement>("inputControl");
const textareaControl = useTemplateRef<HTMLTextAreaElement>("textareaControl");
const controlEl = computed<TextField | null>(() =>
  props.as === "input" ? inputControl.value : textareaControl.value,
);

const initialText = props.modelValue ?? props.defaultValue ?? "";
const reconciler = createReconciler();
let composing = false;
let currentEl: TextField | null = null;
let adoptedPreHydration = false;

function reconcileField(): void {
  if (composing || props.modelValue === undefined) return;
  const el = controlEl.value;
  if (el !== null && el.value !== props.modelValue) {
    el.value = props.modelValue;
    menu.syncExternalValue(props.modelValue);
  }
}

function onInput(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    emit("update:modelValue", target.value);
    if (props.modelValue !== undefined) reconciler.schedule(reconcileField);
  }
}

function onCompositionstart(): void {
  composing = true;
}

function onCompositionend(event: CompositionEvent): void {
  composing = false;
  const target = event.target;
  if (props.modelValue !== undefined && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
    emit("update:modelValue", target.value);
    reconciler.schedule(reconcileField);
  }
}

function isPreHydrationDirty(el: TextField): boolean {
  const normalizedDefault =
    el instanceof HTMLTextAreaElement ? el.defaultValue.replace(/\r\n?/g, "\n") : el.defaultValue;
  return el.value !== normalizedDefault;
}

function syncField(el: TextField | null): void {
  if (el === currentEl) return;
  currentEl = el;
  if (el !== null) {
    const firstMount = !adoptedPreHydration;
    adoptedPreHydration = true;
    const isDisabled = props.disabled || Boolean(field?.disabled()) || el.disabled;

    if (firstMount && isPreHydrationDirty(el)) {
      if (!isDisabled) {
        if (props.modelValue === undefined || el.value !== props.modelValue) {
          emit("update:modelValue", el.value);
        }
        if (props.modelValue !== undefined) reconciler.schedule(reconcileField);
      } else if (props.modelValue !== undefined && el.value !== props.modelValue) {
        el.value = props.modelValue;
      }
    } else if (props.modelValue !== undefined && el.value !== props.modelValue) {
      el.value = props.modelValue;
    } else if (props.modelValue === undefined && initialText !== "" && el.value === "" && el.defaultValue === "") {
      el.defaultValue = initialText;
      el.value = initialText;
    }
  }
  menu.registerField(el);
  field?.register(el);
}

onMounted(() => syncField(controlEl.value));
watch(controlEl, syncField, { flush: "post" });

watch(
  () => props.modelValue,
  (next) => {
    const el = controlEl.value;
    if (el === null || next === undefined) return;
    if (el.value !== next) {
      el.value = next;
      menu.syncExternalValue(next);
    }
  },
);

onBeforeUnmount(() => {
  currentEl = null;
  menu.registerField(null);
  field?.register(null);
});

const bindings = computed(() => {
  const base = menu.inputBindings(props.as);
  const common: Record<string, unknown> = {
    ...base,
    name: props.name,
    disabled: props.disabled ? true : undefined,
    onInput,
    onCompositionstart,
    onCompositionend,
  };
  if (props.as === "input" && initialText !== "") {
    common["^value"] = initialText;
  }
  if (field === null) {
    return mergeProps(common, attrs);
  }
  const fieldAttrs = field.attrs({
    name: props.name,
    disabled: props.disabled,
    ariaLabel: typeof attrs["aria-label"] === "string" ? attrs["aria-label"] : undefined,
    ariaLabelledBy: typeof attrs["aria-labelledby"] === "string" ? attrs["aria-labelledby"] : undefined,
    ariaDescribedBy: typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : undefined,
  });
  const merged = mergeProps({ ...fieldAttrs }, common, attrs);
  merged.id = fieldAttrs.id;
  if (fieldAttrs.name !== undefined) merged.name = fieldAttrs.name;
  if (fieldAttrs.disabled !== undefined) merged.disabled = fieldAttrs.disabled;
  if (fieldAttrs["aria-describedby"] !== undefined) merged["aria-describedby"] = fieldAttrs["aria-describedby"];
  return merged;
});

defineExpose({
  focus: () => controlEl.value?.focus(),
});
</script>

<template>
  <input v-if="props.as === 'input'" ref="inputControl" type="text" v-bind="bindings" />
  <textarea v-else ref="textareaControl" v-bind="bindings">{{ initialText }}</textarea>
</template>

<script setup lang="ts">
import { computed, mergeProps, onMounted, useAttrs, useId, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { createReconciler } from "../shared/controllable.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { fieldKeepsKey } from "./toolbar-fields.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly focusableWhenDisabled?: boolean | undefined;
    readonly as?: "input" | "textarea" | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    disabled: false,
    focusableWhenDisabled: true,
    as: "input",
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const attrs = useAttrs();
const scope = useFamily(ROVING_SCOPE, "JokiToolbarInput", "JokiToolbar");

const key = `joki-toolbar-input-${useId()}`;
const control = useTemplateRef<HTMLElement>("control");
const initialText = props.modelValue ?? props.defaultValue ?? "";
const isServer = typeof document === "undefined";
const reconciler = createReconciler();
let composing = false;

function reconcileControl(): void {
  if (composing || props.modelValue === undefined) return;
  const el = control.value;
  if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.value !== props.modelValue) {
    el.value = props.modelValue;
  }
}

onMounted(() => {
  const el = control.value;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
  if (el.value !== el.defaultValue) {
    if (!isDisabled.value) {
      if (props.modelValue === undefined || el.value !== props.modelValue) {
        emit("update:modelValue", el.value);
      }
      if (props.modelValue !== undefined) reconciler.schedule(reconcileControl);
    } else if (props.modelValue !== undefined && el.value !== props.modelValue) {
      el.value = props.modelValue;
    }
    return;
  }
  if (props.modelValue === undefined) {
    if (props.defaultValue !== undefined && el.value === "" && el.defaultValue === "") {
      el.defaultValue = props.defaultValue;
      el.value = props.defaultValue;
    }
  } else if (el.value !== props.modelValue) {
    el.value = props.modelValue;
  }
});

watch(
  () => props.defaultValue,
  (next) => {
    const el = control.value;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
    const liveValue = el.value;
    el.defaultValue = next ?? "";
    if (el.value !== liveValue) el.value = liveValue;
  },
  { flush: "sync" },
);

const isDisabled = computed<boolean>(() => scope.disabled() || props.disabled);
const isFocusable = computed<boolean>(() => !isDisabled.value || props.focusableWhenDisabled);

scope.register({
  key,
  control,
  disabled: () => isDisabled.value,
  focusable: () => isFocusable.value,
  keepsKey: (event) => fieldKeepsKey(event, control.value),
});

const HANDLED_ATTRS = ["onInput", "onKeydown", "onCompositionstart", "onCompositionend"] as const;

const inputProps = computed<Record<string, unknown>>(() => {
  const disabled = isDisabled.value;
  const focusable = isFocusable.value;
  const nativeDisabled = disabled && !focusable;
  const readonlyDisabled = disabled && !nativeDisabled;

  const base: Record<string, unknown> = {
    tabindex: focusable ? (scope.isTabStop(key) ? 0 : -1) : undefined,
    disabled: nativeDisabled ? true : undefined,
    readonly: readonlyDisabled ? true : undefined,
    "aria-disabled": readonlyDisabled ? "true" : undefined,
    "data-disabled": disabled ? "" : undefined,
    "data-orientation": scope.orientation(),
    onFocus: () => {
      scope.remember(key);
    },
    onInput: (event: Event) => {
      if (isDisabled.value) return;
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        emit("update:modelValue", target.value);
        if (props.modelValue !== undefined) reconciler.schedule(reconcileControl);
      }
      callEventHandler(attrs.onInput, event);
    },
    onCompositionstart: (event: CompositionEvent) => {
      composing = true;
      callEventHandler(attrs.onCompositionstart, event);
    },
    onCompositionend: (event: CompositionEvent) => {
      composing = false;
      if (!isDisabled.value && props.modelValue !== undefined) {
        const target = event.target;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
          emit("update:modelValue", target.value);
          reconciler.schedule(reconcileControl);
        }
      }
      callEventHandler(attrs.onCompositionend, event);
    },
    onKeydown: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      if (isDisabled.value) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
        }
        return;
      }
      callEventHandler(attrs.onKeydown, event);
    },
  };

  if (props.modelValue !== undefined) {
    if (!isServer || props.as === "input") {
      base.value = props.modelValue;
    }
  } else if (isServer && props.as === "input" && props.defaultValue !== undefined) {
    base.value = props.defaultValue;
  }
  return base;
});

const mergedProps = computed(() => mergeProps(inputProps.value, omitAttrs(attrs, HANDLED_ATTRS)));

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <input v-if="props.as === 'input'" ref="control" v-bind="mergedProps" />
  <textarea v-else ref="control" v-bind="mergedProps">{{ initialText }}</textarea>
</template>

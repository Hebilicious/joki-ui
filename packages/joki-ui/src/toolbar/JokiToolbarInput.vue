<script setup lang="ts">
import { computed, mergeProps, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { TOOLBAR } from "./toolbar-context.js";
import { fieldKeepsKey } from "./toolbar-fields.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly disabled?: boolean;
    readonly focusableWhenDisabled?: boolean;
    readonly as?: string;
  }>(),
  {
    modelValue: undefined,
    disabled: false,
    focusableWhenDisabled: true,
    as: "input",
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const attrs = useAttrs();

useFamily(TOOLBAR, "JokiToolbarInput", "JokiToolbar");
const scope = useFamily(ROVING_SCOPE, "JokiToolbarInput", "JokiToolbar");

const key = `joki-toolbar-input-${useId()}`;
const control = useTemplateRef<HTMLElement>("control");

const isDisabled = computed<boolean>(() => scope.disabled() || props.disabled);
const isFocusable = computed<boolean>(() => !isDisabled.value || props.focusableWhenDisabled);

scope.register({
  key,
  control,
  disabled: () => isDisabled.value,
  focusable: () => isFocusable.value,
  keepsKey: (event) => fieldKeepsKey(event, control.value),
});

const HANDLED_ATTRS = ["onInput", "onKeydown", "onFocus"] as const;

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
    onFocus: (event: FocusEvent) => {
      scope.remember(key);
      callEventHandler(attrs.onFocus, event);
    },
    onInput: (event: Event) => {
      if (isDisabled.value) return;
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        emit("update:modelValue", target.value);
      }
      callEventHandler(attrs.onInput, event);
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
    base.value = props.modelValue;
  }
  return base;
});

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="props.as" ref="control" v-bind="mergeProps(inputProps, omitAttrs(attrs, HANDLED_ATTRS))" />
</template>

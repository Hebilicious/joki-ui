<script setup lang="ts">
/* Standalone toggle button and toggle group item.
   Follows the design of ui-sdk's toggle (https://github.com/vercel-labs/ui,
   packages/core/src/components/toggle/toggle.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, inject, mergeProps, onMounted, onScopeDispose, shallowRef, useAttrs, useId, useTemplateRef } from "vue";
import { watchFieldsetDisabled } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { TOGGLE_GROUP } from "./toggle-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled pressed state bound through `v-model:pressed`. Ignored inside `JokiToggleGroup`. */
    readonly pressed?: boolean | undefined;
    /** Initial pressed state when uncontrolled and standalone. */
    readonly defaultPressed?: boolean;
    /** Value identifying this toggle inside a `JokiToggleGroup`. */
    readonly value?: string | undefined;
    readonly disabled?: boolean;
    /** Keeps a disabled standalone toggle in the tab order with `aria-disabled` instead of native `disabled`. */
    readonly focusableWhenDisabled?: boolean;
    readonly as?: string;
  }>(),
  {
    pressed: undefined,
    defaultPressed: false,
    value: undefined,
    disabled: false,
    focusableWhenDisabled: false,
    as: "button",
  },
);
const emit = defineEmits<{ "update:pressed": [pressed: boolean] }>();
const attrs = useAttrs();

const group = inject(TOGGLE_GROUP, null);
const generatedId = useId();
const rovingKey = `joki-toggle-${generatedId}`;
const itemKey = () => props.value ?? rovingKey;

const control = useTemplateRef<HTMLElement>("control");
const localPressed = shallowRef<boolean>(props.pressed ?? props.defaultPressed);
const formDisabled = shallowRef(false);

if (group !== null) {
  group.register({
    key: itemKey,
    rovingKey,
    disabled: () => props.disabled || formDisabled.value,
    control,
  });
}

onMounted(() => {
  const el = control.value;
  if (el === null) return;
  const stopFieldset = watchFieldsetDisabled(el, (disabled) => {
    formDisabled.value = disabled;
  });
  onScopeDispose(stopFieldset);
});

const isPressed = computed<boolean>(() => {
  if (group !== null) return group.isPressed(itemKey());
  return props.pressed !== undefined ? props.pressed : localPressed.value;
});

const isDisabled = computed<boolean>(() => {
  if (group !== null) return group.disabled() || props.disabled || formDisabled.value;
  return props.disabled || formDisabled.value;
});

const focusableDisabled = computed<boolean>(() => group !== null || props.focusableWhenDisabled);

function toggle(): void {
  if (isDisabled.value) return;
  const next = !isPressed.value;
  if (group !== null) {
    if (!group.allows(itemKey(), next, props.disabled || formDisabled.value)) return;
    emit("update:pressed", next);
    group.press(itemKey(), next, props.disabled || formDisabled.value);
    return;
  }
  if (props.pressed === undefined) localPressed.value = next;
  emit("update:pressed", next);
}

const toggleProps = computed<Record<string, unknown>>(() => {
  const isButton = props.as === "button";
  const disabled = isDisabled.value;
  const nativeDisabled = isButton && disabled && !focusableDisabled.value;
  const tabindex =
    group !== null
      ? group.isTabStop(rovingKey)
        ? 0
        : -1
      : isButton
        ? undefined
        : disabled && !focusableDisabled.value
          ? undefined
          : 0;

  return {
    type: isButton ? "button" : undefined,
    role: isButton ? undefined : "button",
    "aria-pressed": isPressed.value ? "true" : "false",
    disabled: nativeDisabled ? true : undefined,
    "aria-disabled": disabled && !nativeDisabled ? "true" : undefined,
    tabindex,
    "data-state": isPressed.value ? "on" : "off",
    "data-disabled": disabled ? "" : undefined,
    "data-orientation": group !== null ? group.orientation() : undefined,
    onFocus: () => {
      if (group !== null) group.remember(rovingKey);
    },
    onClick: (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (isDisabled.value) {
        event.preventDefault();
        return;
      }
      const el = control.value;
      if (group !== null && el !== null && document.activeElement !== el) {
        el.focus({ preventScroll: true });
      }
      toggle();
    },
    onKeydown: (event: KeyboardEvent) => {
      if (event.defaultPrevented || isInputMethodKeydown(event)) return;
      if (props.as !== "button" && event.target === event.currentTarget) {
        if (event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat) toggle();
          return;
        }
        if (event.key === " ") {
          event.preventDefault();
          return;
        }
      }
      if (group !== null) group.keydown(event, control.value);
    },
    onKeyup: (event: KeyboardEvent) => {
      if (event.defaultPrevented || isInputMethodKeydown(event)) return;
      if (props.as !== "button" && event.target === event.currentTarget && event.key === " ") {
        toggle();
      }
    },
  };
});

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="props.as" ref="control" v-bind="mergeProps(toggleProps, attrs)">
    <slot :pressed="isPressed" :disabled="isDisabled" />
  </component>
</template>

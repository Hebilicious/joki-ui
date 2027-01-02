<script setup lang="ts">
/* Standalone toggle button and toggle group item.
   Follows the design of ui-sdk's toggle (https://github.com/vercel-labs/ui,
   packages/core/src/components/toggle/toggle.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, inject, mergeProps, onMounted, onScopeDispose, shallowRef, useAttrs, useId, useTemplateRef } from "vue";
import { createCancelableDetails, useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { watchFieldsetDisabled } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { TOGGLE_GROUP } from "./toggle-context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      pressed: boolean;
      disabled: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled pressed state bound through `v-model:pressed`. Ignored inside `JokiToggleGroup`. */
    readonly pressed?: boolean | undefined;
    /** Initial pressed state when uncontrolled and standalone. */
    readonly defaultPressed?: boolean | undefined;
    /** Value identifying this toggle inside a `JokiToggleGroup`. */
    readonly value?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly focusableWhenDisabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    pressed: undefined,
    defaultPressed: false,
    value: undefined,
    disabled: false,
    focusableWhenDisabled: undefined,
    as: "button",
  },
);
const emit = defineEmits<{
  "update:pressed": [pressed: boolean];
  pressedChange: [pressed: boolean, details: CancelableChangeDetails];
}>();
const attrs = useAttrs();

const group = inject(TOGGLE_GROUP, null);
const rovingScope = group === null ? inject(ROVING_SCOPE, null) : null;
const generatedId = useId();
const rovingKey = `joki-toggle-${generatedId}`;
const itemKey = () => props.value ?? rovingKey;

const control = useTemplateRef<HTMLElement>("control");
const standalone = useControllable<boolean>({
  value: () => props.pressed,
  defaultValue: () => props.defaultPressed,
  onBeforeChange: (next, details) => emit("pressedChange", next, details),
  onUpdate: (next) => emit("update:pressed", next),
});
const formDisabled = shallowRef(false);

const isPressed = computed<boolean>(() => {
  if (group !== null) return group.isPressed(itemKey());
  return standalone.value.value;
});

const isDisabled = computed<boolean>(() => {
  if (group !== null) return group.disabled() || props.disabled || formDisabled.value;
  if (rovingScope !== null) return rovingScope.disabled() || props.disabled || formDisabled.value;
  return props.disabled || formDisabled.value;
});

const focusableDisabled = computed<boolean>(
  () => props.focusableWhenDisabled ?? (group !== null || rovingScope !== null),
);

if (group !== null) {
  group.register({
    key: itemKey,
    rovingKey,
    disabled: () => props.disabled || formDisabled.value,
    focusableWhenDisabled: () => focusableDisabled.value,
    control,
  });
} else if (rovingScope !== null) {
  rovingScope.register({
    key: rovingKey,
    control,
    disabled: () => isDisabled.value,
    focusable: () => !isDisabled.value || focusableDisabled.value,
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

function toggle(): void {
  if (isDisabled.value) return;
  const next = !isPressed.value;
  if (group !== null) {
    const details = createCancelableDetails();
    emit("pressedChange", next, details);
    if (details.canceled) return;
    if (group.press(itemKey(), next)) emit("update:pressed", next);
    return;
  }
  standalone.set(next);
}

const toggleProps = computed<Record<string, unknown>>(() => {
  const isButton = isTag(props.as, "button");
  const disabled = isDisabled.value;
  const focusable = !disabled || focusableDisabled.value;
  const nativeDisabled = isButton && disabled && !focusable;
  const inRoving = group !== null || rovingScope !== null;
  const isStop = group !== null ? group.isTabStop(rovingKey) : rovingScope?.isTabStop(rovingKey) ?? false;
  const tabindex = inRoving
    ? focusable
      ? isStop
        ? 0
        : -1
      : undefined
    : isButton
      ? undefined
      : focusable
        ? 0
        : undefined;

  return {
    type: isButton ? "button" : undefined,
    role: isButton ? undefined : "button",
    "aria-pressed": isPressed.value ? "true" : "false",
    disabled: nativeDisabled ? true : undefined,
    "aria-disabled": disabled && !nativeDisabled ? "true" : undefined,
    tabindex,
    "data-state": isPressed.value ? "on" : "off",
    "data-disabled": disabled ? "" : undefined,
    "data-orientation": group !== null ? group.orientation() : rovingScope?.orientation(),
    onFocus: () => {
      if (group !== null) group.remember(rovingKey);
      else if (rovingScope !== null) rovingScope.remember(rovingKey);
    },
    onClick: (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (isDisabled.value) {
        event.preventDefault();
        return;
      }
      const el = control.value;
      if (inRoving && el !== null && document.activeElement !== el) {
        el.focus({ preventScroll: true });
      }
      toggle();
    },
    onKeydown: (event: KeyboardEvent) => {
      if (event.defaultPrevented || isInputMethodKeydown(event)) return;
      if (!isTag(props.as, "button") && event.target === event.currentTarget) {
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
      if (!isTag(props.as, "button") && event.target === event.currentTarget && event.key === " ") {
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

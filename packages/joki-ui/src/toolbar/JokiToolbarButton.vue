<script setup lang="ts">
import { computed, mergeProps, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import type { ToolbarOrientation } from "./use-joki-toolbar.js";

defineSlots<{
  default?: (props: {
      disabled: boolean;
      orientation: ToolbarOrientation;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean | undefined;
    readonly focusableWhenDisabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    disabled: false,
    focusableWhenDisabled: true,
    as: "button",
  },
);
const attrs = useAttrs();
const scope = useFamily(ROVING_SCOPE, "JokiToolbarButton", "JokiToolbar");

const key = `joki-toolbar-button-${useId()}`;
const control = useTemplateRef<HTMLElement>("control");

const isDisabled = computed<boolean>(() => scope.disabled() || props.disabled);
const isFocusable = computed<boolean>(() => !isDisabled.value || props.focusableWhenDisabled);

scope.register({
  key,
  control,
  disabled: () => isDisabled.value,
  focusable: () => isFocusable.value,
});

const HANDLED_ATTRS = ["onClick", "onKeydown", "onKeyup"] as const;

const buttonProps = computed<Record<string, unknown>>(() => {
  const isButton = isTag(props.as, "button");
  const disabled = isDisabled.value;
  const focusable = isFocusable.value;
  const nativeDisabled = isButton && disabled && !focusable;

  return {
    type: isButton ? "button" : undefined,
    role: isButton ? undefined : "button",
    disabled: nativeDisabled ? true : undefined,
    "aria-disabled": disabled && !nativeDisabled ? "true" : undefined,
    tabindex: focusable ? (scope.isTabStop(key) ? 0 : -1) : undefined,
    "data-disabled": disabled ? "" : undefined,
    "data-orientation": scope.orientation(),
    onFocus: () => {
      scope.remember(key);
    },
    onClick: (event: MouseEvent) => {
      if (isDisabled.value) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      callEventHandler(attrs.onClick, event);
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
      if (event.defaultPrevented) return;
      if (!isButton && event.target === event.currentTarget) {
        if (event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat) control.value?.click();
          return;
        }
        if (event.key === " ") {
          event.preventDefault();
        }
      }
    },
    onKeyup: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event) || isDisabled.value) return;
      callEventHandler(attrs.onKeyup, event);
      if (!event.defaultPrevented && !isButton && event.target === event.currentTarget && event.key === " ") {
        control.value?.click();
      }
    },
  };
});

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="props.as" ref="control" v-bind="mergeProps(buttonProps, omitAttrs(attrs, HANDLED_ATTRS))">
    <slot :disabled="isDisabled" :orientation="scope.orientation()" />
  </component>
</template>

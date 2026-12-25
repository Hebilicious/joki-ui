<script setup lang="ts">
import { computed, inject, mergeProps, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { MENU } from "./menu-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: string;
    readonly disabled?: boolean;
    readonly focusableWhenDisabled?: boolean | undefined;
  }>(),
  {
    as: "button",
    disabled: false,
    focusableWhenDisabled: undefined,
  },
);
const attrs = useAttrs();
const menu = useFamily(MENU, "JokiMenuTrigger", "JokiMenu");
const rovingScope = inject(ROVING_SCOPE, null);

const rovingKey = `joki-menu-trigger-${useId()}`;
const control = useTemplateRef<HTMLElement>("control");

const isDisabled = computed<boolean>(() => (rovingScope?.disabled() ?? false) || props.disabled);
const isFocusable = computed<boolean>(() => !isDisabled.value || (props.focusableWhenDisabled ?? rovingScope !== null));

if (rovingScope !== null) {
  rovingScope.register({
    key: rovingKey,
    control,
    disabled: () => isDisabled.value,
    focusable: () => isFocusable.value,
  });
}

const HANDLED_ATTRS = ["onClick", "onKeydown", "onKeyup", "onFocus"] as const;

const triggerProps = computed<Record<string, unknown>>(() => {
  const { onClick: menuClick, onKeydown: menuKeydown, ...menuAttrs } = menu.trigger;
  const isButton = props.as === "button";
  const disabled = isDisabled.value;
  const focusable = isFocusable.value;
  const nativeDisabled = isButton && disabled && !focusable;

  return {
    ...menuAttrs,
    type: isButton ? "button" : undefined,
    role: isButton ? undefined : "button",
    disabled: nativeDisabled ? true : undefined,
    "aria-disabled": disabled && !nativeDisabled ? "true" : undefined,
    tabindex:
      rovingScope !== null ? (focusable ? (rovingScope.isTabStop(rovingKey) ? 0 : -1) : undefined) : undefined,
    "data-disabled": disabled ? "" : undefined,
    "data-orientation": rovingScope !== null ? rovingScope.orientation() : undefined,
    onFocus: (event: FocusEvent) => {
      if (rovingScope !== null) rovingScope.remember(rovingKey);
      callEventHandler(attrs.onFocus, event);
    },
    onClick: (event: MouseEvent) => {
      if (isDisabled.value) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      callEventHandler(attrs.onClick, event);
      if (!event.defaultPrevented) menuClick();
    },
    onKeydown: (event: KeyboardEvent) => {
      if (isInputMethodKeydown(event)) return;
      if (isDisabled.value) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          return;
        }
        if (rovingScope !== null) rovingScope.keydown(event, control.value);
        return;
      }
      callEventHandler(attrs.onKeydown, event);
      if (event.defaultPrevented) return;
      menuKeydown(event);
      if (event.defaultPrevented) return;
      if (!isButton && event.target === event.currentTarget) {
        if (event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat) menuClick();
          return;
        }
        if (event.key === " ") {
          event.preventDefault();
          return;
        }
      }
      if (rovingScope !== null) rovingScope.keydown(event, control.value);
    },
    onKeyup: (event: KeyboardEvent) => {
      if (isDisabled.value || isInputMethodKeydown(event)) return;
      callEventHandler(attrs.onKeyup, event);
      if (!event.defaultPrevented && !isButton && event.target === event.currentTarget && event.key === " ") {
        menuClick();
      }
    },
  };
});

defineExpose({ focus: () => (control.value ?? menu.elements.trigger())?.focus() });
</script>

<template>
  <component :is="props.as" ref="control" v-bind="mergeProps(triggerProps, omitAttrs(attrs, HANDLED_ATTRS))">
    <slot :open="menu.open.value" />
  </component>
</template>

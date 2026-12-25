<script setup lang="ts">
import { computed, inject, mergeProps, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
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
menu.registerTrigger();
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

const HANDLED_ATTRS = ["onClick", "onKeydown"] as const;

const triggerProps = computed<Record<string, unknown>>(() => {
  const { onClick: menuClick, onKeydown: menuKeydown, onFocus: menuFocus, ...menuAttrs } = menu.trigger;
  const isButton = props.as === "button";
  const disabled = isDisabled.value;
  const focusable = isFocusable.value;
  const nativeDisabled = isButton && disabled && !focusable;

  return {
    ...menuAttrs,
    type: isButton ? "button" : undefined,
    ...(nativeDisabled ? { disabled: true } : {}),
    ...(disabled && !nativeDisabled ? { "aria-disabled": "true" } : {}),
    ...(disabled ? { "data-disabled": "" } : {}),
    ...(rovingScope !== null
      ? {
          tabindex: focusable ? (rovingScope.isTabStop(rovingKey) ? 0 : -1) : undefined,
          "data-orientation": rovingScope.orientation(),
        }
      : {}),
    onFocus:
      menuFocus === undefined && rovingScope === null
        ? undefined
        : () => {
            menuFocus?.();
            rovingScope?.remember(rovingKey);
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
        }
        return;
      }
      callEventHandler(attrs.onKeydown, event);
      if (event.defaultPrevented) return;
      menuKeydown(event);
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

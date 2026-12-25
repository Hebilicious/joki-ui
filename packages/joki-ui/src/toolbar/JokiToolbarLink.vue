<script setup lang="ts">
import { computed, mergeProps, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { TOOLBAR } from "./toolbar-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly focusableWhenDisabled?: boolean;
    readonly as?: string;
  }>(),
  {
    disabled: false,
    focusableWhenDisabled: true,
    as: "a",
  },
);
const attrs = useAttrs();

useFamily(TOOLBAR, "JokiToolbarLink", "JokiToolbar");
const scope = useFamily(ROVING_SCOPE, "JokiToolbarLink", "JokiToolbar");

const key = `joki-toolbar-link-${useId()}`;
const control = useTemplateRef<HTMLElement>("control");

const isDisabled = computed<boolean>(() => scope.disabled() || props.disabled);
const isFocusable = computed<boolean>(() => !isDisabled.value || props.focusableWhenDisabled);

scope.register({
  key,
  control,
  disabled: () => isDisabled.value,
  focusable: () => isFocusable.value,
});

const HANDLED_ATTRS = ["onClick", "onKeydown", "onFocus"] as const;

const linkProps = computed<Record<string, unknown>>(() => {
  const disabled = isDisabled.value;
  const focusable = isFocusable.value;

  return {
    tabindex: focusable ? (scope.isTabStop(key) ? 0 : -1) : -1,
    "aria-disabled": disabled ? "true" : undefined,
    "data-disabled": disabled ? "" : undefined,
    "data-orientation": scope.orientation(),
    onFocus: (event: FocusEvent) => {
      scope.remember(key);
      callEventHandler(attrs.onFocus, event);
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
    },
  };
});

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="props.as" ref="control" v-bind="mergeProps(linkProps, omitAttrs(attrs, HANDLED_ATTRS))">
    <slot :disabled="isDisabled" :orientation="scope.orientation()" />
  </component>
</template>

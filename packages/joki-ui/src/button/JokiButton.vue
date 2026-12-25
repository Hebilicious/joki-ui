<script setup lang="ts">
/* Button primitive with focusableWhenDisabled, non-button element support,
   async pending announcement, and optional JokiTooltip trigger hosting.

   The design follows ui-sdk's button primitive (https://github.com/vercel-labs/ui,
   packages/core/src/components/button/button.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, inject, mergeProps, onBeforeUnmount, onMounted, onUpdated, useAttrs, useTemplateRef } from "vue";
import { omitAttrs } from "../shared/event-attrs.js";
import { IN_TOOLTIP_CONTENT, mergeIdTokens, TOOLTIP } from "../tooltip/tooltip-context.js";
import { useJokiButton, type ButtonState, type ButtonType } from "./use-joki-button.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ButtonState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: string;
    readonly type?: ButtonType;
    readonly disabled?: boolean;
    readonly focusableWhenDisabled?: boolean;
    readonly pendingAnnouncement?: string | undefined;
  }>(),
  {
    as: "button",
    type: "button",
    disabled: false,
    focusableWhenDisabled: false,
    pendingAnnouncement: undefined,
  },
);

const attrs = useAttrs();
const control = useTemplateRef<HTMLElement>("control");

const inTooltipContent = inject(IN_TOOLTIP_CONTENT, false);
const tooltip = inTooltipContent ? null : inject(TOOLTIP, null);

const button = useJokiButton({
  element: control,
  as: () => props.as,
  type: () => props.type,
  disabled: () => props.disabled,
  focusableWhenDisabled: () => props.focusableWhenDisabled,
  pendingAnnouncement: () => props.pendingAnnouncement,
  hasHref: () => attrs.href !== undefined && attrs.href !== null && attrs.href !== false,
  onClickAttr: () => attrs.onClick,
  onKeydownAttr: () => attrs.onKeydown,
  onKeyupAttr: () => attrs.onKeyup,
});

const HANDLED_ATTRS = ["onClick", "onKeydown", "onKeyup"] as const;

const bindings = computed<Record<string, unknown>>(() => {
  const userAttrs = omitAttrs(attrs, HANDLED_ATTRS);
  if (tooltip === null) {
    return mergeProps(button.buttonProps.value, userAttrs);
  }
  const merged = mergeProps(tooltip.trigger, button.buttonProps.value, userAttrs);
  merged["aria-labelledby"] = mergeIdTokens(attrs["aria-labelledby"], tooltip.trigger["aria-labelledby"]);
  merged["aria-describedby"] = mergeIdTokens(attrs["aria-describedby"], tooltip.trigger["aria-describedby"]);
  return merged;
});

onMounted(() => {
  if (tooltip !== null) {
    tooltip.triggerElement.value = control.value;
    tooltip.inspectTrigger(control.value);
  }
});

onUpdated(() => {
  if (tooltip !== null) {
    tooltip.triggerElement.value = control.value;
    tooltip.inspectTrigger(control.value);
  }
});

onBeforeUnmount(() => {
  if (tooltip !== null && tooltip.triggerElement.value === control.value) {
    tooltip.triggerElement.value = null;
  }
});

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="props.as" ref="control" v-bind="bindings">
    <slot :disabled="button.disabled.value" :pending="button.pending.value" :error="button.error.value" />
  </component>
</template>

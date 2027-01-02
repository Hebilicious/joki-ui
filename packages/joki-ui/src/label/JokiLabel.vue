<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef } from "vue";
import { activateControl, bindLabel, ownControl, pressesInside } from "./label-dom.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Id of the native or custom control this label names and activates. */
    readonly for?: string | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    for: undefined,
    as: "label",
  },
);

const attrs = useAttrs();
const generatedId = `joki-label-${useId()}`;
const element = useTemplateRef<HTMLElement>("label");

function onMousedown(event: MouseEvent): void {
  if (event.defaultPrevented || event.detail <= 1) return;
  const el = element.value;
  if (el !== null && !pressesInside(event, el, ownControl(el))) {
    event.preventDefault();
  }
}

function onClick(event: MouseEvent): void {
  if (event.defaultPrevented) return;
  const el = element.value;
  if (el === null) return;
  const control = ownControl(el);
  if (control === undefined || pressesInside(event, el, control)) return;
  activateControl(control, event);
}

const bindings = computed(() => {
  const merged = mergeProps(attrs, {
    ...(props.for !== undefined ? { for: props.for } : {}),
    onMousedown,
    onClick,
  });
  const ownId = typeof attrs.id === "string" && attrs.id.length > 0 ? attrs.id : undefined;
  merged.id = ownId ?? generatedId;
  return merged;
});

let unbind: (() => void) | undefined;

onMounted(() => {
  if (element.value !== null) {
    unbind = bindLabel(element.value);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});
</script>

<template>
  <component :is="props.as" ref="label" v-bind="bindings">
    <slot />
  </component>
</template>

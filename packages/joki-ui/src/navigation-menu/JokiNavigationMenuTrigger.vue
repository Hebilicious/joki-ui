<script setup lang="ts">
import { useActorRef } from "@xstate/vue";
import { computed, onBeforeUnmount, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { NAVIGATION_MENU, NAVIGATION_MENU_ITEM } from "./navigation-menu-context.js";
import { triggerPressMachine, type NavigationMenuOpener } from "./navigation-menu-machine.js";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly as?: string;
  }>(),
  { disabled: false, as: "button" },
);

const menu = useFamily(NAVIGATION_MENU, "JokiNavigationMenuTrigger", "JokiNavigationMenu");
const item = useFamily(NAVIGATION_MENU_ITEM, "JokiNavigationMenuTrigger", "JokiNavigationMenuItem");
if (item.menuId !== menu.id) {
  throw new Error("<JokiNavigationMenuTrigger> must be used inside <JokiNavigationMenuItem>");
}

const triggerRef = useTemplateRef<HTMLElement>("trigger");
const itemValue = computed(() => item.value());
const isOpen = computed(() => menu.value.value === itemValue.value);
const controlsVisible = computed(() => isOpen.value || menu.presentContents.value.has(itemValue.value));

const press = useActorRef(triggerPressMachine, {
  input: { getTrigger: () => triggerRef.value },
});

watch(
  [itemValue, triggerRef],
  ([key, el], previous) => {
    const prevKey = previous?.[0];
    if (prevKey !== undefined && prevKey !== key) {
      menu.registerTrigger(prevKey, null, () => props.disabled);
    }
    menu.registerTrigger(key, el, () => props.disabled);
  },
  { immediate: true, flush: "sync" },
);

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) press.send({ type: "RESET" });
  },
  { flush: "sync" },
);

onBeforeUnmount(() => {
  menu.registerTrigger(itemValue.value, null, () => props.disabled);
});

function onPointerDown(event: PointerEvent): void {
  if (props.disabled || event.button !== 0) return;
  press.send({ type: "POINTER_DOWN", pointerId: event.pointerId, pointerType: event.pointerType });
}

function onPointerCancel(event: PointerEvent): void {
  press.send({ type: "POINTER_CANCEL", pointerId: event.pointerId });
}

function onClick(event: MouseEvent): void {
  const pointerType = press.getSnapshot().context.pointerType;
  press.send({ type: "RESET" });
  if (props.disabled) return;
  const by: Exclude<NavigationMenuOpener, "hover" | "imperative"> =
    event.detail === 0 && pointerType === null
      ? "keyboard"
      : pointerType === "touch"
        ? "touch"
        : "pointer";
  menu.onTriggerPress(itemValue.value, by, event);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Enter" || event.key === " ") {
    press.send({ type: "RESET" });
    if (props.as !== "button" && !props.disabled) {
      event.preventDefault();
      menu.onTriggerPress(itemValue.value, "keyboard", event);
      return;
    }
  }
  menu.onTriggerKeydown(itemValue.value, event);
}

const listeners = {
  onPointerdown: onPointerDown,
  onPointercancel: onPointerCancel,
  onPointerenter: (event: PointerEvent) => menu.onTriggerPointerEnter(itemValue.value, event, props.disabled),
  onPointermove: (event: PointerEvent) => menu.onTriggerPointerMove(itemValue.value, event, props.disabled),
  onPointerleave: (event: PointerEvent) => menu.onTriggerPointerLeave(itemValue.value, event),
  onClick,
  onKeydown,
};

defineExpose({ focus: () => triggerRef.value?.focus() });
</script>

<template>
  <component
    :is="props.as"
    ref="trigger"
    :id="menu.triggerId(itemValue)"
    :type="props.as === 'button' ? 'button' : undefined"
    :aria-expanded="String(isOpen)"
    :aria-controls="controlsVisible ? menu.contentId(itemValue) : undefined"
    :disabled="props.as === 'button' && props.disabled ? true : undefined"
    :aria-disabled="props.as !== 'button' && props.disabled ? 'true' : undefined"
    :data-disabled="props.disabled ? '' : undefined"
    :data-state="isOpen ? 'open' : 'closed'"
    v-bind="listeners"
  >
    <slot :open="isOpen" :disabled="props.disabled" />
  </component>
</template>

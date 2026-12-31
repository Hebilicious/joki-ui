<script setup lang="ts">
import { computed, onBeforeUnmount, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { NAVIGATION_MENU, NAVIGATION_MENU_ITEM } from "./navigation-menu-context.js";
import type { NavigationMenuOpener } from "./navigation-menu-machine.js";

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

type PointerPressState =
  | { readonly kind: "idle" }
  | {
      readonly kind: "pressing";
      readonly pointerId: number;
      readonly pointerType: string;
      readonly cleanup: () => void;
    }
  | {
      readonly kind: "released";
      readonly pointerType: string;
      readonly cancelReset: () => void;
    };

let pointerPress: PointerPressState = { kind: "idle" };

function resetPointerPress(): void {
  if (pointerPress.kind === "pressing") {
    pointerPress.cleanup();
  } else if (pointerPress.kind === "released") {
    pointerPress.cancelReset();
  }
  pointerPress = { kind: "idle" };
}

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
    if (disabled) resetPointerPress();
  },
  { flush: "sync" },
);

onBeforeUnmount(() => {
  resetPointerPress();
  menu.registerTrigger(itemValue.value, null, () => props.disabled);
});

function onPointerDown(event: PointerEvent): void {
  if (props.disabled || event.button !== 0) return;
  resetPointerPress();

  const doc = triggerRef.value?.ownerDocument ?? null;
  const view = doc?.defaultView ?? null;
  const { pointerId, pointerType } = event;

  const onDocumentPointerUp = (upEvent: PointerEvent): void => {
    if (pointerPress.kind !== "pressing" || upEvent.pointerId !== pointerId) return;
    const releasedInside =
      upEvent.target instanceof Node && Boolean(triggerRef.value?.contains(upEvent.target));
    resetPointerPress();
    if (!releasedInside || view === null) return;
    const timer = view.setTimeout(resetPointerPress, 0);
    pointerPress = {
      kind: "released",
      pointerType,
      cancelReset: () => view.clearTimeout(timer),
    };
  };

  const onDocumentPointerCancel = (cancelEvent: PointerEvent): void => {
    if (pointerPress.kind === "pressing" && cancelEvent.pointerId === pointerId) {
      resetPointerPress();
    }
  };

  doc?.addEventListener("pointerup", onDocumentPointerUp, true);
  doc?.addEventListener("pointercancel", onDocumentPointerCancel, true);
  view?.addEventListener("blur", resetPointerPress);

  pointerPress = {
    kind: "pressing",
    pointerId,
    pointerType,
    cleanup: () => {
      doc?.removeEventListener("pointerup", onDocumentPointerUp, true);
      doc?.removeEventListener("pointercancel", onDocumentPointerCancel, true);
      view?.removeEventListener("blur", resetPointerPress);
    },
  };
}

function onPointerCancel(event: PointerEvent): void {
  if (pointerPress.kind === "pressing" && event.pointerId === pointerPress.pointerId) {
    resetPointerPress();
  }
}

function onClick(event: MouseEvent): void {
  const pointerType = pointerPress.kind === "idle" ? null : pointerPress.pointerType;
  resetPointerPress();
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
    resetPointerPress();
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

<script setup lang="ts">
import { useActorRef } from "@xstate/vue";
import { computed, onBeforeUnmount, useAttrs, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { usePolymorphicElement, buildActionBindings, isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { NAVIGATION_MENU, NAVIGATION_MENU_ITEM } from "./navigation-menu-context.js";
import { triggerPressMachine, type NavigationMenuOpener } from "./navigation-menu-machine.js";

defineSlots<{
  default?: (props: {
      open: boolean;
      disabled: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { disabled: false, as: "button" },
);

const attrs = useAttrs();
const menu = useFamily(NAVIGATION_MENU, "JokiNavigationMenuTrigger", "JokiNavigationMenu");
const item = useFamily(NAVIGATION_MENU_ITEM, "JokiNavigationMenuTrigger", "JokiNavigationMenuItem");
if (item.menuId !== menu.id) {
  throw new Error("<JokiNavigationMenuTrigger> must be used inside <JokiNavigationMenuItem>");
}

const [triggerRef, vEl] = usePolymorphicElement();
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

onBeforeUnmount(() => {
  menu.registerTrigger(itemValue.value, null, () => props.disabled);
});

function onPointerDown(event: PointerEvent): void {
  if (props.disabled || event.button !== 0) return;
  press.send({ type: "POINTER_DOWN", pointerId: event.pointerId, pointerType: event.pointerType });
}

function onPress(event: MouseEvent): void {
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
    if (!isTag(props.as, "button") && !props.disabled) {
      event.preventDefault();
      menu.onTriggerPress(itemValue.value, "keyboard", event);
      return;
    }
  }
  menu.onTriggerKeydown(itemValue.value, event);
}

const bindings = computed(() =>
  buildActionBindings({
    as: props.as,
    element: triggerRef.value,
    disabled: props.disabled,
    keyboardActivation: false,
    attrs,
    extra: {
      id: menu.triggerId(itemValue.value),
      "aria-expanded": String(isOpen.value),
      "aria-controls": controlsVisible.value ? menu.contentId(itemValue.value) : undefined,
      "data-disabled": props.disabled ? "" : undefined,
      "data-state": isOpen.value ? "open" : "closed",
      onPointerdown: onPointerDown,
      onPointerenter: (event: PointerEvent) => menu.onTriggerPointerEnter(itemValue.value, event, props.disabled),
      onPointermove: (event: PointerEvent) => menu.onTriggerPointerMove(itemValue.value, event, props.disabled),
      onPointerleave: (event: PointerEvent) => menu.onTriggerPointerLeave(itemValue.value, event),
    },
    onPress,
    onKeydown,
  }),
);

defineExpose({ focus: () => triggerRef.value?.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :open="isOpen" :disabled="props.disabled" />
  </component>
</template>

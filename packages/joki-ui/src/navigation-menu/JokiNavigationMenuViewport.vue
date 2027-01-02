<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import type { PlacementOptions } from "../shared/placement.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer, promoteToTopLayer } from "../shared/top-layer.js";
import { useAnchoredPlacement } from "../shared/use-anchored-placement.js";
import { NAVIGATION_MENU } from "./navigation-menu-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { NavigationMenuOrientation } from "./navigation-menu-keyboard.js";

defineSlots<{
  default?: (props: {
      open: boolean;
      orientation: NavigationMenuOrientation;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly placement?: PlacementOptions | undefined;
  }>(),
  { as: "div", placement: undefined },
);

const menu = useFamily(NAVIGATION_MENU, "JokiNavigationMenuViewport", "JokiNavigationMenu");
const viewportRef = useTemplateRef<HTMLElement>("viewport");

const presence = usePresence({
  open: menu.open,
  element: viewportRef,
  onExitComplete: () => menu.onViewportExitComplete(),
});

watch(
  viewportRef,
  (el) => {
    menu.viewportEl.value = el;
  },
  { immediate: true, flush: "sync" },
);

watch(
  () => presence.present.value,
  (present) => {
    menu.viewportPresent.value = present;
  },
  { immediate: true, flush: "sync" },
);

useAnchoredPlacement(
  () => menu.activeTriggerElement(),
  viewportRef,
  () => presence.present.value,
  () => menu.defaultPlacement(props.placement),
  `--${menu.viewportId().replace(/[^\w-]/g, "-")}-anchor`,
);

watch(
  [viewportRef, () => presence.present.value],
  ([el, present]) => {
    if (el === null) return;
    if (present) promoteToTopLayer(el);
    else leaveTopLayer(el);
  },
  { flush: "post" },
);

onBeforeUnmount(() => {
  if (viewportRef.value !== null) leaveTopLayer(viewportRef.value);
  menu.viewportEl.value = null;
});

const listeners = {
  onKeydown: (event: KeyboardEvent) => {
    if (viewportRef.value !== null) menu.onSurfaceKeydown(event, viewportRef.value);
  },
  onPointerenter: menu.onSurfacePointerEnter,
  onPointerleave: menu.onSurfacePointerLeave,
  onFocusout: menu.onFocusOut,
};
</script>

<template>
  <component
    :is="props.as"
    ref="viewport"
    :id="menu.viewportId()"
    :data-joki-navigation-menu="menu.id"
    data-joki-panel=""
    popover="manual"
    tabindex="-1"
    :hidden="presence.present.value ? undefined : ''"
    :data-state="presence.state.value"
    :data-orientation="menu.orientation.value"
    v-bind="listeners"
  >
    <slot :open="menu.open.value" :orientation="menu.orientation.value" />
  </component>
</template>

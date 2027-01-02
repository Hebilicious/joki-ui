<script setup lang="ts">
import { onBeforeUnmount, shallowRef, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { NAVIGATION_MENU } from "./navigation-menu-context.js";
import { bindIndicatorElement } from "./navigation-menu-dom.js";

const props = withDefaults(
  defineProps<{
    readonly as?: string;
    readonly followHover?: boolean;
  }>(),
  { as: "div", followHover: false },
);

const menu = useFamily(NAVIGATION_MENU, "JokiNavigationMenuIndicator", "JokiNavigationMenu");
const indicatorRef = useTemplateRef<HTMLElement>("indicator");
const visible = shallowRef(false);

let stopTracker: (() => void) | undefined;
let unregister: (() => void) | undefined;

watch(
  indicatorRef,
  (el) => {
    stopTracker?.();
    unregister?.();
    stopTracker = undefined;
    unregister = undefined;
    if (el === null) {
      visible.value = false;
      return;
    }
    const tracker = bindIndicatorElement(el, {
      target: () =>
        menu.triggerOf(menu.value.value) ??
        menu
          .topLevelItems()
          .find((item) => item.matches('[data-joki-nav-link][aria-current="page"]')),
      list: () => menu.listEl.value,
      items: () => menu.topLevelItems(),
      root: () => menu.rootEl.value,
      followHover: () => props.followHover,
      onVisible: (next) => {
        visible.value = next;
      },
    });
    stopTracker = tracker.dispose;
    unregister = menu.registerIndicator(tracker.update);
  },
  { flush: "post" },
);

onBeforeUnmount(() => {
  unregister?.();
  stopTracker?.();
});
</script>

<template>
  <component
    :is="props.as"
    ref="indicator"
    aria-hidden="true"
    :data-state="visible ? 'visible' : 'hidden'"
    :data-orientation="menu.orientation.value"
  >
    <slot :open="menu.open.value" :visible="visible" :orientation="menu.orientation.value" />
  </component>
</template>

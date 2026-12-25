<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import type { PlacementOptions } from "../shared/placement.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer, promoteToTopLayer } from "../shared/top-layer.js";
import { useAnchoredPlacement } from "../shared/use-anchored-placement.js";
import { NAVIGATION_MENU, NAVIGATION_MENU_ITEM } from "./navigation-menu-context.js";
import { createHiddenCollapse } from "./navigation-menu-dom.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: string;
    readonly placement?: PlacementOptions | undefined;
    readonly keepMounted?: boolean;
    readonly hiddenUntilFound?: boolean;
  }>(),
  { as: "div", placement: undefined, keepMounted: false, hiddenUntilFound: false },
);

const attrs = useAttrs();
const menu = useFamily(NAVIGATION_MENU, "JokiNavigationMenuContent", "JokiNavigationMenu");
const item = useFamily(NAVIGATION_MENU_ITEM, "JokiNavigationMenuContent", "JokiNavigationMenuItem");
if (item.menuId !== menu.id) {
  throw new Error("<JokiNavigationMenuContent> must be used inside <JokiNavigationMenuItem>");
}

const itemValue = computed(() => item.value());
const isOpen = computed(() => menu.value.value === itemValue.value);
const contentRef = useTemplateRef<HTMLElement>("content");

const presence = usePresence({
  open: isOpen,
  element: contentRef,
  onExitComplete: () => menu.onContentExitComplete(itemValue.value),
});

const kept = computed(() => props.keepMounted || props.hiddenUntilFound);
const inViewport = computed(() => menu.isContentInViewport(itemValue.value, presence.present.value));
const shown = computed(() => isOpen.value || presence.present.value || inViewport.value);
const shouldRender = computed(() => shown.value || kept.value);
const standalone = computed(() => !menu.hasViewport.value);
const motion = computed(() => menu.contentMotion(itemValue.value));

useAnchoredPlacement(
  () => menu.triggerOf(itemValue.value),
  contentRef,
  () => standalone.value && presence.present.value,
  () => menu.defaultPlacement(props.placement),
  `--${menu.contentId(itemValue.value).replace(/[^\w-]/g, "-")}-anchor`,
);

watch(
  [itemValue, shouldRender],
  ([key, present], previous) => {
    const prevKey = previous?.[0];
    if (prevKey !== undefined && prevKey !== key) {
      menu.setContentPresent(prevKey, false);
    }
    menu.setContentPresent(key, present);
  },
  { immediate: true, flush: "sync" },
);

watch(
  [itemValue, contentRef],
  ([key, el], previous) => {
    const prevKey = previous?.[0];
    if (prevKey !== undefined && prevKey !== key) {
      menu.registerContent(prevKey, null);
    }
    menu.registerContent(key, el);
  },
  { immediate: true, flush: "sync" },
);

let stopObservingSize: (() => void) | undefined;
watch(
  [contentRef, inViewport, isOpen],
  ([el, insideViewport, openNow]) => {
    stopObservingSize?.();
    stopObservingSize = undefined;
    if (el !== null && insideViewport) {
      stopObservingSize = menu.viewportSize.observe(el);
      if (openNow) menu.viewportSize.measure(el);
    }
  },
  { immediate: true, flush: "post" },
);

watch(
  [contentRef, () => standalone.value && presence.present.value],
  ([el, active]) => {
    if (el === null) return;
    if (active) promoteToTopLayer(el);
    else leaveTopLayer(el);
  },
  { flush: "post" },
);

watch(
  () => presence.status.value,
  (status) => {
    if (status !== "closing" || !inViewport.value) return;
    const el = contentRef.value;
    if (el !== null && el.contains(el.ownerDocument.activeElement)) {
      menu.triggerOf(itemValue.value)?.focus({ preventScroll: true });
    }
  },
);

let collapseCleanup: (() => void) | undefined;
watch(
  [contentRef, () => props.hiddenUntilFound && !shown.value && !inViewport.value],
  ([el, shouldCollapse]) => {
    collapseCleanup?.();
    collapseCleanup = undefined;
    if (el === null || !props.hiddenUntilFound) return;
    const collapse = createHiddenCollapse(el);
    collapse.apply(shouldCollapse);
    collapseCleanup = () => collapse.release();
  },
  { immediate: true, flush: "post" },
);

let stopBeforeMatch: (() => void) | undefined;
watch(
  [contentRef, () => props.hiddenUntilFound],
  ([el, findable]) => {
    stopBeforeMatch?.();
    stopBeforeMatch = undefined;
    if (el === null || !findable) return;
    const onBeforeMatch = (event: Event) => {
      menu.openItem(itemValue.value, "find-in-page", "imperative", event);
    };
    el.addEventListener("beforematch", onBeforeMatch);
    stopBeforeMatch = () => el.removeEventListener("beforematch", onBeforeMatch);
  },
  { immediate: true, flush: "sync" },
);

onBeforeUnmount(() => {
  stopObservingSize?.();
  collapseCleanup?.();
  stopBeforeMatch?.();
  menu.registerContent(itemValue.value, null);
  menu.setContentPresent(itemValue.value, false);
});

const bindings = computed(() => ({
  id: menu.contentId(itemValue.value),
  "data-joki-navigation-menu": menu.id,
  "data-joki-nav-content": "",
  "data-state": presence.state.value,
  "data-motion": motion.value,
  "data-orientation": menu.orientation.value,
  hidden: shown.value ? undefined : props.hiddenUntilFound ? "until-found" : "",
  tabindex: standalone.value ? -1 : undefined,
  popover: standalone.value ? "manual" : undefined,
  "data-joki-panel": standalone.value ? "" : undefined,
  onKeydown: (event: KeyboardEvent) => {
    if (standalone.value && contentRef.value !== null) {
      menu.onSurfaceKeydown(event, contentRef.value);
    }
  },
  onPointerenter: (event: PointerEvent) => {
    if (standalone.value) menu.onSurfacePointerEnter(event);
  },
  onPointerleave: (event: PointerEvent) => {
    if (standalone.value) menu.onSurfacePointerLeave(event);
  },
  onFocusout: (event: FocusEvent) => {
    if (standalone.value) menu.onFocusOut(event);
  },
}));
</script>

<template>
  <Teleport v-if="shouldRender" :to="menu.viewportEl.value ?? 'body'" :disabled="!inViewport">
    <component :is="props.as" ref="content" v-bind="mergeProps(bindings, attrs)">
      <slot :open="isOpen" :motion="motion" :orientation="menu.orientation.value" />
    </component>
  </Teleport>
</template>

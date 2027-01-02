<script setup lang="ts">
import { onBeforeUnmount, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { NAVIGATION_MENU } from "./navigation-menu-context.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      current: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly current?: boolean | undefined;
    readonly closeOnSelect?: boolean | undefined;
  }>(),
  { as: "a", current: false, closeOnSelect: undefined },
);

const menu = useFamily(NAVIGATION_MENU, "JokiNavigationMenuLink", "JokiNavigationMenu");
const [linkRef, vEl] = usePolymorphicElement();

watch(
  linkRef,
  (el, prev) => {
    if (prev) menu.unregisterLink(prev);
    if (el) menu.registerLink(el);
  },
  { immediate: true, flush: "sync" },
);

onBeforeUnmount(() => {
  menu.unregisterLink(linkRef.value);
});

const listeners = {
  onClick: (event: MouseEvent) => menu.onLinkClick(event, props.closeOnSelect),
};
</script>

<template>
  <component
    :is="props.as"
    v-el
    data-joki-nav-link=""
    :aria-current="props.current ? 'page' : undefined"
    :data-current="props.current ? '' : undefined"
    v-bind="listeners"
  >
    <slot :current="props.current" />
  </component>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { NAVIGATION_MENU, NAVIGATION_MENU_ITEM } from "./navigation-menu-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly value?: string | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { value: undefined, as: "li" },
);

const menu = useFamily(NAVIGATION_MENU, "JokiNavigationMenuItem", "JokiNavigationMenu");
const fallbackValue = `joki-nav-item-${useId()}`;
const itemValue = computed(() => props.value ?? fallbackValue);
const isOpen = computed(() => menu.value.value === itemValue.value);

provideFamily(NAVIGATION_MENU_ITEM, {
  menuId: menu.id,
  value: () => itemValue.value,
});
</script>

<template>
  <component :is="props.as" :data-state="isOpen ? 'open' : 'closed'">
    <slot :open="isOpen" />
  </component>
</template>

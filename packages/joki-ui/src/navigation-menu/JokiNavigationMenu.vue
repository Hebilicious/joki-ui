<script setup lang="ts">
import { computed, inject, onBeforeUnmount, useId, useTemplateRef, watch } from "vue";
import { provideFamily } from "../shared/context.js";
import type { PlacementOptions } from "../shared/placement.js";
import {
  NAVIGATION_MENU,
  NAVIGATION_MENU_ITEM,
  type NavigationMenuValueChangeDetails,
} from "./navigation-menu-context.js";
import type { NavigationMenuOrientation } from "./navigation-menu-keyboard.js";
import { useJokiNavigationMenu } from "./use-joki-navigation-menu.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: string | null;
      open: boolean;
      orientation: NavigationMenuOrientation;
      nested: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | null | undefined;
    readonly defaultValue?: string | null | undefined;
    readonly openDelay?: number | undefined;
    readonly closeDelay?: number | undefined;
    readonly openOnHover?: boolean | undefined;
    readonly closeOnSelect?: boolean | undefined;
    readonly orientation?: NavigationMenuOrientation | undefined;
    readonly placement?: PlacementOptions | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: null,
    openDelay: 50,
    closeDelay: 50,
    openOnHover: true,
    closeOnSelect: true,
    orientation: "horizontal",
    placement: undefined,
    as: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string | null];
  valueChange: [value: string | null, details: NavigationMenuValueChangeDetails];
  openChangeComplete: [open: boolean];
}>();

const parentMenu = inject(NAVIGATION_MENU, null);
const parentItem = inject(NAVIGATION_MENU_ITEM, null);
const parent =
  parentMenu !== null && parentItem !== null && parentItem.menuId === parentMenu.id
    ? {
        value: () => parentMenu.value.value,
        item: parentItem.value(),
        closeForLink: parentMenu.closeForLink,
      }
    : undefined;

const menu = useJokiNavigationMenu({
  id: `joki-nav-${useId()}`,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  openDelay: () => props.openDelay,
  closeDelay: () => props.closeDelay,
  openOnHover: () => props.openOnHover,
  closeOnSelect: () => props.closeOnSelect,
  orientation: () => props.orientation,
  placement: () => props.placement,
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onValueChange: (value, details) => emit("valueChange", value, details),
  onOpenChangeComplete: (open) => emit("openChangeComplete", open),
  parent,
});

provideFamily(NAVIGATION_MENU, menu);

const rootRef = useTemplateRef<HTMLElement>("root");
watch(
  rootRef,
  (el) => {
    menu.rootEl.value = el;
  },
  { immediate: true, flush: "sync" },
);
onBeforeUnmount(() => {
  menu.rootEl.value = null;
});

const tag = computed(() => props.as ?? (menu.nested ? "div" : "nav"));
const listeners = {
  onKeydown: menu.onRootKeydown,
  onFocusout: menu.onFocusOut,
};
</script>

<template>
  <component
    :is="tag"
    ref="root"
    :data-joki-navigation-menu="menu.id"
    :data-orientation="menu.orientation.value"
    :data-state="menu.open.value ? 'open' : 'closed'"
    :data-nested="menu.nested ? '' : undefined"
    v-bind="listeners"
  >
    <slot
      :value="menu.value.value"
      :open="menu.open.value"
      :orientation="menu.orientation.value"
      :nested="menu.nested"
    />
  </component>
</template>

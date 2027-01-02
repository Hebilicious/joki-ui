<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { TABS } from "./tabs-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(
  defineProps<{
    /** Pairs the tab with the `JokiTabsPanel` of the same value. */
    readonly value: string;
    /** Arrow keys skip the tab, and it never selects. */
    readonly disabled?: boolean | undefined;
    /** The element to render; `a` points at its panel with `href`, so the tab works before hydration. */
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { disabled: false, as: "button" },
);
const tabs = useFamily(TABS, "JokiTabsTab", "JokiTabs");
const tab = { value: props.value, disabled: () => props.disabled, as: () => props.as };
tabs.registerTab(tab);
</script>

<template>
  <component :is="props.as" v-bind="tabs.tab(tab)">
    <slot />
  </component>
</template>

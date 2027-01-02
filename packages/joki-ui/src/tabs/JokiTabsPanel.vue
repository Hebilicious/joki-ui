<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { TABS } from "./tabs-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(
  defineProps<{
    /** The value of the tab this panel belongs to. */
    readonly value: string;
    /** Overrides the tabs' `hiddenUntilFound` for this panel. Unset, the tabs' applies. */
    readonly hiddenUntilFound?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { hiddenUntilFound: undefined, as: "div" },
);
const tabs = useFamily(TABS, "JokiTabsPanel", "JokiTabs");
const panel = { value: props.value, hiddenUntilFound: () => props.hiddenUntilFound };
</script>

<template>
  <component :is="props.as" v-bind="tabs.panel(panel)">
    <slot />
  </component>
</template>

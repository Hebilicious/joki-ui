<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { TABS } from "./tabs-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const tabs = useFamily(TABS, "JokiTabsList", "JokiTabs");
</script>

<template>
  <component :is="props.as" v-bind="tabs.list">
    <slot />
  </component>
</template>

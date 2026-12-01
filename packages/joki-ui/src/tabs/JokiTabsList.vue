<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { TABS } from "./tabs-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const tabs = useFamily(TABS, "JokiTabsList", "JokiTabs");
</script>

<template>
  <component :is="props.as" v-bind="tabs.list">
    <slot />
  </component>
</template>

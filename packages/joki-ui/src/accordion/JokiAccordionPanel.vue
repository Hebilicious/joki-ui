<script setup lang="ts">
import JokiCollapsiblePanel from "../collapsible/JokiCollapsiblePanel.vue";
import { useFamily } from "../shared/context.js";
import { ACCORDION_ITEM } from "./accordion-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
useFamily(ACCORDION_ITEM, "JokiAccordionPanel", "JokiAccordionItem");
</script>

<template>
  <JokiCollapsiblePanel :as="props.as">
    <slot />
  </JokiCollapsiblePanel>
</template>

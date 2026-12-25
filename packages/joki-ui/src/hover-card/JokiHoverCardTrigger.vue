<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { HOVER_CARD } from "./hover-card-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "a" });
const hoverCard = useFamily(HOVER_CARD, "JokiHoverCardTrigger", "JokiHoverCard");

defineExpose({ focus: () => hoverCard.elements.trigger()?.focus() });
</script>

<template>
  <component :is="props.as" :type="props.as === 'button' ? 'button' : undefined" v-bind="hoverCard.trigger">
    <slot :open="hoverCard.open.value" />
  </component>
</template>

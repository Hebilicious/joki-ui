<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { HOVER_CARD } from "./hover-card-context.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "a" });
const hoverCard = useFamily(HOVER_CARD, "JokiHoverCardTrigger", "JokiHoverCard");

defineExpose({ focus: () => hoverCard.elements.trigger()?.focus() });
</script>

<template>
  <component :is="props.as" :type="isTag(props.as, 'button') ? 'button' : undefined" v-bind="hoverCard.trigger">
    <slot :open="hoverCard.open.value" />
  </component>
</template>

<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { bindPanel, bindPresence, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { usePresence } from "../shared/presence.js";
import { HOVER_CARD } from "./hover-card-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const hoverCard = useFamily(HOVER_CARD, "JokiHoverCardContent", "JokiHoverCard");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(hoverCard.elements, panel, useAttrs());
const presence = usePresence({
  open: () => hoverCard.open.value,
  element: hoverCard.elements.panel,
});
bindPresence(hoverCard.elements, presence.present);
const layer = useFloatingLayer({
  panel: hoverCard.elements.panel,
  active: () => hoverCard.open.value,
  dismiss: () => {
    hoverCard.open.value = false;
  },
  bindings: () => ({
    ...hoverCard.panel,
    "data-state": presence.state.value,
  }),
});
</script>

<template>
  <component :is="props.as" v-if="presence.present.value" ref="panel" v-bind="layer.bindings()">
    <slot :open="hoverCard.open.value" />
  </component>
</template>

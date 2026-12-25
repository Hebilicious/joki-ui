<script setup lang="ts">
import { onMounted, shallowRef } from "vue";
import { trackPanel, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { usePresence } from "../shared/presence.js";
import { HOVER_CARD } from "./hover-card-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const hoverCard = useFamily(HOVER_CARD, "JokiHoverCardContent", "JokiHoverCard");
const mounted = shallowRef(false);
onMounted(() => {
  mounted.value = true;
});
const presence = usePresence({
  open: () => hoverCard.open.value,
  element: hoverCard.elements.panel,
});
trackPanel(hoverCard.elements, () => mounted.value && presence.present.value);
const layer = useFloatingLayer({
  panel: hoverCard.elements.panel,
  active: () => hoverCard.open.value,
  dismiss: () => {
    hoverCard.dismiss("escape-key");
  },
  bindings: () => ({
    ...hoverCard.panel,
    "data-state": presence.state.value,
  }),
});
</script>

<template>
  <component :is="props.as" v-if="presence.present.value" v-bind="layer.bindings()">
    <slot :open="hoverCard.open.value" />
  </component>
</template>

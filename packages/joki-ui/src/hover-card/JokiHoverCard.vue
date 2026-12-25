<script setup lang="ts">
import { partElements, provideFamily } from "../shared/context.js";
import { HOVER_CARD_HOVER_PRESET } from "../shared/hover-intent.js";
import type { PlacementOptions } from "../shared/placement.js";
import { HOVER_CARD } from "./hover-card-context.js";
import { useJokiHoverCard } from "./use-joki-hover-card.js";

const open = defineModel<boolean>("open", { default: false });
const props = withDefaults(
  defineProps<{
    readonly placement?: PlacementOptions;
    readonly role?: "region" | "dialog";
    readonly openDelay?: number | undefined;
    readonly closeDelay?: number | undefined;
    readonly disabled?: boolean;
  }>(),
  {
    placement: () => ({}),
    role: "region",
    openDelay: HOVER_CARD_HOVER_PRESET.openDelay,
    closeDelay: HOVER_CARD_HOVER_PRESET.closeDelay,
    disabled: false,
  },
);

const elements = partElements();
const hoverCard = useJokiHoverCard({
  open,
  trigger: elements.trigger,
  panel: elements.panel,
  panelId: elements.panelId,
  placement: () => props.placement,
  role: () => props.role,
  openDelay: () => props.openDelay ?? HOVER_CARD_HOVER_PRESET.openDelay,
  closeDelay: () => props.closeDelay ?? HOVER_CARD_HOVER_PRESET.closeDelay,
  disabled: () => props.disabled,
});
provideFamily(HOVER_CARD, {
  elements,
  open,
  get trigger() {
    return { ...hoverCard.trigger, id: elements.triggerId };
  },
  get panel() {
    return hoverCard.panel;
  },
});
</script>

<template>
  <slot :open="open" />
</template>

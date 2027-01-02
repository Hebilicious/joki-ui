<script setup lang="ts">
import { partElements, provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { HOVER_CARD_HOVER_PRESET } from "../shared/hover-intent.js";
import type { PlacementOptions } from "../shared/placement.js";
import { HOVER_CARD } from "./hover-card-context.js";
import { useJokiHoverCard } from "./use-joki-hover-card.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly open?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly placement?: PlacementOptions | undefined;
    readonly role?: "region" | "dialog" | undefined;
    readonly openDelay?: number | undefined;
    readonly closeDelay?: number | undefined;
    readonly disabled?: boolean | undefined;
  }>(),
  {
    open: undefined,
    defaultOpen: false,
    placement: () => ({}),
    role: "region",
    openDelay: HOVER_CARD_HOVER_PRESET.openDelay,
    closeDelay: HOVER_CARD_HOVER_PRESET.closeDelay,
    disabled: false,
  },
);
const emit = defineEmits<{
  "update:open": [open: boolean];
  openChange: [open: boolean, details: CancelableChangeDetails];
}>();

const open = useControllable<boolean>({
  value: () => props.open,
  defaultValue: () => props.defaultOpen,
  onBeforeChange: (next, details) => emit("openChange", next, details),
  onUpdate: (next) => emit("update:open", next),
});

const elements = partElements();
const hoverCard = useJokiHoverCard({
  open: open.model,
  trigger: elements.trigger,
  panel: elements.panel,
  panelId: () => elements.panelId,
  present: elements.present,
  placement: () => props.placement,
  role: () => props.role,
  openDelay: () => props.openDelay ?? HOVER_CARD_HOVER_PRESET.openDelay,
  closeDelay: () => props.closeDelay ?? HOVER_CARD_HOVER_PRESET.closeDelay,
  disabled: () => props.disabled,
});
provideFamily(HOVER_CARD, {
  elements,
  open: open.model,
  get trigger() {
    return { ...hoverCard.trigger, id: elements.triggerId };
  },
  get panel() {
    return hoverCard.panel;
  },
});
</script>

<template>
  <slot :open="open.value.value" />
</template>

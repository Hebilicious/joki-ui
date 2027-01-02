<script setup lang="ts">
import type { PlacementOptions } from "../shared/placement.js";
import { useJokiPopover } from "./use-joki-popover.js";
import { partElements, provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { POPOVER } from "./popover-context.js";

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
    readonly role?: "dialog" | "region" | undefined;
    readonly focusOnOpen?: boolean | undefined;
    readonly triggerTogglesOpen?: boolean | undefined;
  }>(),
  { open: undefined, defaultOpen: false, placement: () => ({}), role: "dialog", focusOnOpen: true, triggerTogglesOpen: true },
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
const popover = useJokiPopover({
  open: open.model,
  trigger: elements.trigger,
  panel: elements.panel,
  panelId: () => elements.panelId,
  present: elements.present,
  placement: () => props.placement,
  role: () => props.role,
  focusOnOpen: () => props.focusOnOpen,
  triggerTogglesOpen: () => props.triggerTogglesOpen,
});
provideFamily(POPOVER, {
  elements,
  open: open.model,
  get trigger() {
    return { ...popover.trigger, id: elements.triggerId };
  },
  get panel() {
    return popover.panel;
  },
});
</script>

<template>
  <slot :open="open.value.value" />
</template>

<script setup lang="ts">
import { provide, shallowRef } from "vue";
import { partElements, provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import type { HoverWarmGroup } from "../shared/hover-intent.js";
import type { PlacementOptions } from "../shared/placement.js";
import { IN_TOOLTIP_CONTENT, TOOLTIP } from "./tooltip-context.js";
import { useJokiTooltip, type TooltipType } from "./use-joki-tooltip.js";

defineSlots<{
  default?: (props: {
      open: boolean;
      instant: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly open?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly type?: TooltipType | undefined;
    readonly placement?: PlacementOptions | undefined;
    readonly openDelay?: number | undefined;
    readonly closeDelay?: number | undefined;
    readonly focusDelay?: number | undefined;
    readonly disabled?: boolean | undefined;
    readonly closeOnPress?: boolean | undefined;
    readonly warmGroup?: HoverWarmGroup | null | undefined;
  }>(),
  {
    open: undefined,
    defaultOpen: false,
    type: undefined,
    placement: undefined,
    openDelay: undefined,
    closeDelay: undefined,
    focusDelay: undefined,
    disabled: false,
    closeOnPress: true,
    warmGroup: undefined,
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
const triggerElement = shallowRef<HTMLElement | null>(null);

const tooltip = useJokiTooltip({
  open: open.model,
  trigger: () => triggerElement.value ?? elements.trigger(),
  panel: elements.panel,
  panelId: () => elements.panelId,
  type: () => props.type,
  placement: () => props.placement,
  openDelay: () => props.openDelay,
  closeDelay: () => props.closeDelay,
  focusDelay: () => props.focusDelay,
  disabled: () => props.disabled,
  closeOnPress: () => props.closeOnPress,
  warmGroup: props.warmGroup,
});

provide(IN_TOOLTIP_CONTENT, false);

provideFamily(TOOLTIP, {
  elements,
  triggerElement,
  open: tooltip.open,
  present: tooltip.present,
  instant: tooltip.instant,
  inspectTrigger: tooltip.inspectTrigger,
  get trigger() {
    return { ...tooltip.trigger, id: elements.triggerId };
  },
  get content() {
    return tooltip.content;
  },
});
</script>

<template>
  <slot :open="tooltip.open.value" :instant="tooltip.instant.value" />
</template>

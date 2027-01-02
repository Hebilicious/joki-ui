<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { bindPanel, bindPresence, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer } from "../shared/top-layer.js";
import { POPOVER } from "./popover-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly keepMounted?: boolean | undefined;
  }>(),
  { as: "div", keepMounted: false },
);
const popover = useFamily(POPOVER, "JokiPopoverContent", "JokiPopover");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(popover.elements, panel, useAttrs());

const presence = usePresence({
  open: () => popover.open.value,
  element: popover.elements.panel,
  onExitComplete: () => {
    const el = popover.elements.panel.value;
    if (props.keepMounted && el !== null) leaveTopLayer(el);
  },
});
bindPresence(popover.elements, presence.present);

const rendered = computed(() => presence.present.value || props.keepMounted);

const layer = useFloatingLayer({
  panel: popover.elements.panel,
  active: () => popover.open.value,
  dismiss: () => {
    popover.open.value = false;
  },
  bindings: () => ({
    ...popover.panel,
    "data-state": presence.state.value,
    hidden: props.keepMounted && !presence.present.value ? "" : undefined,
  }),
});
</script>

<template>
  <component :is="props.as" v-if="rendered" ref="panel" v-bind="layer.bindings()">
    <slot />
  </component>
</template>

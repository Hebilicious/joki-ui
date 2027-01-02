<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { POPOVER } from "./popover-context.js";
import { bindPanel, useFamily } from "../shared/context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const popover = useFamily(POPOVER, "JokiPopoverContent", "JokiPopover");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(popover.elements, panel, useAttrs());
const layer = useFloatingLayer({
  panel: popover.elements.panel,
  active: () => popover.open.value,
  dismiss: () => {
    popover.open.value = false;
  },
  bindings: () => popover.panel,
});
</script>

<template>
  <component :is="props.as" v-if="popover.open.value" ref="panel" v-bind="layer.bindings()">
    <slot />
  </component>
</template>

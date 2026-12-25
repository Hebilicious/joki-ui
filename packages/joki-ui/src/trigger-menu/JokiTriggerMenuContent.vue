<script setup lang="ts">
import { useFloatingLayer } from "../shared/floating-layer.js";
import { trackPanel, useFamily } from "../shared/context.js";
import { TRIGGER_MENU } from "./trigger-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const menu = useFamily(TRIGGER_MENU, "JokiTriggerMenuContent", "JokiTriggerMenu");
trackPanel(menu.elements, () => menu.isOpen());

const layer = useFloatingLayer({
  panel: menu.elements.panel,
  active: () => menu.isOpen(),
  dismiss: () => menu.dismiss("escape-key"),
  bindings: () => menu.contentBindings(),
});
</script>

<template>
  <component :is="props.as" v-if="menu.isMounted()" v-bind="layer.bindings()">
    <slot />
  </component>
</template>

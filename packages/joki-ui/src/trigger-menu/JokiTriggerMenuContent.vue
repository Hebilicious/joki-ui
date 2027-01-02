<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { bindPanel, useFamily } from "../shared/context.js";
import { TRIGGER_MENU } from "./trigger-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const menu = useFamily(TRIGGER_MENU, "JokiTriggerMenuContent", "JokiTriggerMenu");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(menu.elements, panel, useAttrs());

const layer = useFloatingLayer({
  panel: menu.elements.panel,
  active: () => menu.isOpen(),
  dismiss: () => menu.dismiss("escape-key"),
  bindings: () => menu.contentBindings(),
});
</script>

<template>
  <component :is="props.as" v-if="menu.isMounted()" ref="panel" v-bind="layer.bindings()">
    <slot />
  </component>
</template>

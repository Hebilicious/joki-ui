<script setup lang="ts">
import { mergeProps, useAttrs, useTemplateRef } from "vue";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { MENU } from "./menu-context.js";
import { bindPanel, useFamily } from "../shared/context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const attrs = useAttrs();
const menu = useFamily(MENU, "JokiMenuContent", "JokiMenu");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(menu.elements, panel, attrs);
const layer = useFloatingLayer({
  panel: menu.elements.panel,
  active: () => menu.open.value,
  dismiss: () => {
    menu.open.value = false;
  },
  bindings: () => menu.panel,
});

function panelBindings() {
  const labelled = attrs["aria-label"] !== undefined || attrs["aria-labelledby"] !== undefined;
  return mergeProps(
    labelled || !menu.hasTrigger() ? {} : { "aria-labelledby": menu.elements.triggerId },
    layer.bindings(),
    attrs,
  );
}
</script>

<template>
  <component :is="props.as" v-if="menu.open.value" ref="panel" v-bind="panelBindings()">
    <slot />
  </component>
</template>

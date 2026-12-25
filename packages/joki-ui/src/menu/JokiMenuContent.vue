<script setup lang="ts">
import { mergeProps, useAttrs } from "vue";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { MENU } from "./menu-context.js";
import { trackPanel, useFamily } from "../shared/context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const attrs = useAttrs();
const menu = useFamily(MENU, "JokiMenuContent", "JokiMenu");
trackPanel(menu.elements, () => menu.open.value);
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
  <component :is="props.as" v-if="menu.open.value" v-bind="panelBindings()">
    <slot />
  </component>
</template>

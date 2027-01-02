<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { bindPanel, bindPresence, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer } from "../shared/top-layer.js";
import { MENU } from "./menu-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly keepMounted?: boolean | undefined;
  }>(),
  { as: "div", keepMounted: false },
);
const attrs = useAttrs();
const menu = useFamily(MENU, "JokiMenuContent", "JokiMenu");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(menu.elements, panel, attrs);

const presence = usePresence({
  open: () => menu.open.value,
  element: menu.elements.panel,
  onExitComplete: () => {
    const el = menu.elements.panel.value;
    if (props.keepMounted && el !== null) leaveTopLayer(el);
  },
});
bindPresence(menu.elements, presence.present);

const rendered = computed(() => presence.present.value || props.keepMounted);

const layer = useFloatingLayer({
  panel: menu.elements.panel,
  active: () => menu.open.value,
  dismiss: () => {
    menu.open.value = false;
  },
  bindings: () => ({
    ...menu.panel,
    "data-state": presence.state.value,
    hidden: props.keepMounted && !presence.present.value ? "" : undefined,
  }),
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
  <component :is="props.as" v-if="rendered" ref="panel" v-bind="panelBindings()">
    <slot />
  </component>
</template>

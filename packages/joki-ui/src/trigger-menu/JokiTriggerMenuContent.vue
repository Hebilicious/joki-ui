<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { bindPanel, bindPresence, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer } from "../shared/top-layer.js";
import { TRIGGER_MENU } from "./trigger-context.js";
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
const menu = useFamily(TRIGGER_MENU, "JokiTriggerMenuContent", "JokiTriggerMenu");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(menu.elements, panel, useAttrs());

const presence = usePresence({
  open: () => menu.isOpen(),
  element: menu.elements.panel,
  onExitComplete: () => {
    const el = menu.elements.panel.value;
    if (props.keepMounted && el !== null) leaveTopLayer(el);
  },
});
bindPresence(menu.elements, presence.present);

const rendered = computed(() => menu.isMounted() || presence.present.value || props.keepMounted);

const layer = useFloatingLayer({
  panel: menu.elements.panel,
  active: () => menu.isOpen(),
  dismiss: () => menu.dismiss("escape-key"),
  bindings: () => {
    const base = menu.contentBindings();
    return {
      ...base,
      "data-state": presence.state.value,
      hidden: base.hidden ?? (props.keepMounted && !presence.present.value ? "" : undefined),
    };
  },
});
</script>

<template>
  <component :is="props.as" v-if="rendered" ref="panel" v-bind="layer.bindings()">
    <slot />
  </component>
</template>

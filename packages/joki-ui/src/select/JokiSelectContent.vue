<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { bindPanel, bindPresence, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer } from "../shared/top-layer.js";
import { SELECT } from "./select-context.js";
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
const select = useFamily(SELECT, "JokiSelectContent", "JokiSelect");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(select.elements, panel, useAttrs());

const presence = usePresence({
  open: () => select.isOpen(),
  element: select.elements.panel,
  onExitComplete: () => {
    const el = select.elements.panel.value;
    if (props.keepMounted && el !== null) leaveTopLayer(el);
  },
});
bindPresence(select.elements, presence.present);

const rendered = computed(() => presence.present.value || props.keepMounted);

const layer = useFloatingLayer({
  panel: select.elements.panel,
  active: () => select.isOpen(),
  dismiss: () => {
    select.close();
  },
  bindings: () => ({
    ...select.panel,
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

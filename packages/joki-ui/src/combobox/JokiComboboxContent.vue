<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { bindPanel, bindPresence, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer } from "../shared/top-layer.js";
import { COMBOBOX } from "./combobox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { ComboboxStatus } from "./combobox-context.js";

defineSlots<{
  default?: (props: {
      status: ComboboxStatus;
      count: number;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly keepMounted?: boolean | undefined;
  }>(),
  { as: "div", keepMounted: false },
);
const combobox = useFamily(COMBOBOX, "JokiComboboxContent", "JokiCombobox");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(combobox.elements, panel, useAttrs());

const presence = usePresence({
  open: combobox.isOpen,
  element: combobox.elements.panel,
  onExitComplete: () => {
    const el = combobox.elements.panel.value;
    if (props.keepMounted && el !== null) leaveTopLayer(el);
  },
});
bindPresence(combobox.elements, presence.present);

const rendered = computed(() => presence.present.value || props.keepMounted);

const layer = useFloatingLayer({
  panel: combobox.elements.panel,
  active: combobox.isOpen,
  dismiss: combobox.dismiss,
  bindings: () => ({
    ...combobox.panelBindings(),
    "data-state": presence.state.value,
    hidden: props.keepMounted && !presence.present.value ? "" : undefined,
  }),
});
</script>

<template>
  <component :is="props.as" v-if="rendered" ref="panel" v-bind="layer.bindings()">
    <slot :status="combobox.status()" :count="combobox.count()" />
  </component>
</template>

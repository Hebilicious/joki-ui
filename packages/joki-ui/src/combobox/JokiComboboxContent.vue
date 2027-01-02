<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { bindPanel, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { COMBOBOX } from "./combobox-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const combobox = useFamily(COMBOBOX, "JokiComboboxContent", "JokiCombobox");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(combobox.elements, panel, useAttrs());

const layer = useFloatingLayer({
  panel: combobox.elements.panel,
  active: combobox.isOpen,
  dismiss: combobox.dismiss,
  bindings: combobox.panelBindings,
});
</script>

<template>
  <component :is="props.as" v-if="combobox.isOpen()" ref="panel" v-bind="layer.bindings()">
    <slot :status="combobox.status()" :count="combobox.count()" />
  </component>
</template>

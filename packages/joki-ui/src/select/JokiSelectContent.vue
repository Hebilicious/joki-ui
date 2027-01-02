<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { SELECT } from "./select-context.js";
import { bindPanel, useFamily } from "../shared/context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const select = useFamily(SELECT, "JokiSelectContent", "JokiSelect");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(select.elements, panel, useAttrs());
const layer = useFloatingLayer({
  panel: select.elements.panel,
  active: () => select.isOpen(),
  dismiss: () => {
    select.close();
  },
  bindings: () => select.panel,
});
</script>

<template>
  <component :is="props.as" v-if="select.isOpen()" ref="panel" v-bind="layer.bindings()">
    <slot />
  </component>
</template>

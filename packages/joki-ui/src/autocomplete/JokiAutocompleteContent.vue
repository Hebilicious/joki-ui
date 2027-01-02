<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { bindPanel, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteContent", "JokiAutocomplete");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(autocomplete.elements, panel, useAttrs());

const layer = useFloatingLayer({
  panel: autocomplete.elements.panel,
  active: autocomplete.isOpen,
  dismiss: autocomplete.dismiss,
  bindings: autocomplete.panelBindings,
});
</script>

<template>
  <component :is="props.as" v-if="autocomplete.isOpen()" ref="panel" v-bind="layer.bindings()">
    <slot :items="autocomplete.visibleItems()" :status="autocomplete.status()" :count="autocomplete.count()" />
  </component>
</template>

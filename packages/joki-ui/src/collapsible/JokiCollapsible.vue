<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { COLLAPSIBLE } from "./collapsible-context.js";
import { useJokiCollapsible } from "./use-joki-collapsible.js";

const open = defineModel<boolean>("open", { default: false });
const props = withDefaults(defineProps<{ readonly disabled?: boolean }>(), { disabled: false });

const details = useTemplateRef<HTMLDetailsElement>("details");
const panelElement = shallowRef<HTMLElement | null>(null);
const collapsible = useJokiCollapsible({ open, disabled: () => props.disabled, details, panel: panelElement });
provideFamily(COLLAPSIBLE, {
  open,
  panelElement,
  get trigger() {
    return collapsible.trigger;
  },
  get panel() {
    return collapsible.panel;
  },
});
</script>

<!--
  The page may open or close the <details> before hydration; `data-allow-mismatch` keeps Vue from reporting the `open`
  it finds as a mismatch, and on mount the element's state becomes `open`.
-->
<template>
  <details ref="details" data-allow-mismatch="attribute" v-bind="collapsible.root">
    <slot :open="open" />
  </details>
</template>

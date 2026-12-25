<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { COMBOBOX } from "./combobox-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const combobox = useFamily(COMBOBOX, "JokiComboboxContent", "JokiCombobox");

let mounted = false;
let stopScroll: (() => void) | undefined;

onMounted(() => {
  mounted = true;
});

watch(
  () => combobox.isOpen(),
  (shown) => {
    stopScroll?.();
    stopScroll = undefined;
    if (typeof document === "undefined") return;
    const panel = shown ? document.getElementById(combobox.elements.panelId) : null;
    if (mounted && shown && panel === null) {
      throw new Error(
        `The open panel #${combobox.elements.panelId} is not in the document; did a call site set the part's id?`,
      );
    }
    combobox.elements.panel.value = panel;
    if (panel !== null) {
      stopScroll = combobox.bindScrollLoadMore(panel);
    }
  },
  { immediate: true, flush: "post" },
);

onBeforeUnmount(() => {
  stopScroll?.();
  combobox.elements.panel.value = null;
});

const layer = useFloatingLayer({
  panel: combobox.elements.panel,
  active: combobox.isOpen,
  dismiss: combobox.dismiss,
  bindings: combobox.panelBindings,
});
</script>

<template>
  <component :is="props.as" v-if="combobox.isOpen()" v-bind="layer.bindings()">
    <slot :status="combobox.status()" :count="combobox.count()" />
  </component>
</template>

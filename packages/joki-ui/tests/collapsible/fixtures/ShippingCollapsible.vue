<script setup lang="ts">
import { ref } from "vue";
import JokiCollapsible from "../../../src/collapsible/JokiCollapsible.vue";
import JokiCollapsiblePanel from "../../../src/collapsible/JokiCollapsiblePanel.vue";
import JokiCollapsibleTrigger from "../../../src/collapsible/JokiCollapsibleTrigger.vue";

const props = withDefaults(defineProps<{ readonly initialOpen?: boolean; readonly disabled?: boolean }>(), {
  initialOpen: false,
  disabled: false,
});
const open = ref(props.initialOpen);
const lines = ref(["Ships from Lisbon in two days."]);
</script>

<!--
  One root <div> because of a vize bug, not a joki-ui need: vize writes a multi-root Vapor component's server HTML
  wrapped in virtual-DOM fragment markers ("[" and "]" comments), but Vue 3.6.0-rc.15+ writes a Vapor range
  ("[$" and "]" in rc.17), and its Vapor runtime only hydrates that range, so a multi-root fixture fails with
  "Hydration node mismatch".
  Bug: https://github.com/Hebilicious/vize/issues/19 (fix: https://github.com/Hebilicious/vize/pull/20).
  Remove the wrapper once a vize release with the fix is in the catalog.
-->
<template>
  <div>
    <JokiCollapsible v-model:open="open" :disabled="props.disabled" class="shipping">
      <JokiCollapsibleTrigger>Shipping</JokiCollapsibleTrigger>
      <JokiCollapsiblePanel class="shipping-panel">
        <p v-for="line in lines" :key="line">{{ line }}</p>
        <a id="returns" href="#returns">Returns</a>
      </JokiCollapsiblePanel>
    </JokiCollapsible>
    <button type="button" @click="open = !open">Toggle from outside</button>
    <button type="button" @click="lines.push(`Line ${lines.length + 1}`)">Add a line</button>
    <output>{{ open ? "open" : "closed" }}</output>
  </div>
</template>

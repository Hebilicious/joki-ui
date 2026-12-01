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

<!-- One root: Vapor hydrates a fixture whose root is a fragment against different markers than the server writes. -->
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

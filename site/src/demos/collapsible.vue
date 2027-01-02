<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiCollapsible, JokiCollapsiblePanel, JokiCollapsibleTrigger } from "joki-ui";

const open = ref(true);
</script>

<template>
  <JokiCollapsible v-model:open="open" class="jk-card" style="padding: 0; overflow: hidden">
    <JokiCollapsibleTrigger style="display: block; padding: 12px 14px; font-weight: 600; cursor: pointer">
      {{ open ? "▾" : "▸" }} Native &lt;details&gt; disclosure
    </JokiCollapsibleTrigger>
    <JokiCollapsiblePanel style="padding: 0 14px 14px" class="jk-muted">
      Works before hydration, opens on browser find-in-page, and exposes <code>--joki-collapsible-panel-height</code>.
    </JokiCollapsiblePanel>
  </JokiCollapsible>
</template>

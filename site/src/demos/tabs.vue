<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiTabs, JokiTabsList, JokiTabsPanel, JokiTabsTab } from "joki-ui";

const manager = ref("pnpm");
</script>

<template>
  <JokiTabs v-model="manager" class="jk-card">
    <JokiTabsList class="jk-row" style="gap: 6px; margin-bottom: 12px" aria-label="Package manager">
      <JokiTabsTab value="pnpm" class="jk-btn">pnpm</JokiTabsTab>
      <JokiTabsTab value="npm" class="jk-btn">npm</JokiTabsTab>
      <JokiTabsTab value="bun" class="jk-btn">bun</JokiTabsTab>
    </JokiTabsList>
    <JokiTabsPanel value="pnpm"><code class="jk-code-pill">pnpm add joki-ui vue xstate @xstate/vue</code></JokiTabsPanel>
    <JokiTabsPanel value="npm"><code class="jk-code-pill">npm i joki-ui vue xstate @xstate/vue</code></JokiTabsPanel>
    <JokiTabsPanel value="bun"><code class="jk-code-pill">bun add joki-ui vue xstate @xstate/vue</code></JokiTabsPanel>
  </JokiTabs>
</template>

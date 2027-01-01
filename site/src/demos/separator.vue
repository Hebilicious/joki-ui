<script setup lang="ts" vapor>
import { JokiSeparator } from "joki-ui";
</script>

<template>
  <div class="jk-card jk-stack" style="gap: 12px">
    <div>
      <strong>joki-ui</strong>
      <p class="jk-muted" style="margin: 2px 0 0">Semantic horizontal and vertical dividers.</p>
    </div>
    <JokiSeparator orientation="horizontal" style="height: 1px; background: var(--line-strong)" />
    <div class="jk-row" style="gap: 12px">
      <span>Docs</span>
      <JokiSeparator orientation="vertical" decorative style="width: 1px; height: 16px; background: var(--line-strong)" />
      <span>Components</span>
      <JokiSeparator orientation="vertical" decorative style="width: 1px; height: 16px; background: var(--line-strong)" />
      <span>llms.txt</span>
    </div>
  </div>
</template>

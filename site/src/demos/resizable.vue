<script setup lang="ts" vapor>
import { JokiResizable, JokiResizableHandle, JokiResizablePanel } from "joki-ui";
</script>

<template>
  <JokiResizable
    orientation="horizontal"
    style="display: flex; width: 100%; max-width: 440px; height: 136px; border: 1px solid var(--line-strong); border-radius: 10px; overflow: hidden; background: var(--surface)"
  >
    <JokiResizablePanel id="sidebar" :default-size="35" :min-size="20" collapsible style="padding: 14px; background: var(--surface2)">
      <strong>Sidebar</strong>
      <p class="jk-muted" style="margin: 4px 0 0">Drag or press arrows / Enter</p>
    </JokiResizablePanel>
    <JokiResizableHandle
      aria-label="Resize sidebar"
      style="width: 8px; background: var(--line); cursor: col-resize; flex: none"
    />
    <JokiResizablePanel id="editor" :min-size="30" style="padding: 14px">
      <strong>Editor</strong>
      <p class="jk-muted" style="margin: 4px 0 0">WAI-ARIA window splitter</p>
    </JokiResizablePanel>
  </JokiResizable>
</template>

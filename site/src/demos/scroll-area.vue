<script setup lang="ts" vapor>
import {
  JokiScrollArea,
  JokiScrollAreaContent,
  JokiScrollAreaScrollbar,
  JokiScrollAreaThumb,
  JokiScrollAreaViewport,
} from "joki-ui";

const rows = Array.from({ length: 16 }, (_, index) => `Event #${index + 1} — Hydrated Vapor component cleanly`);
</script>

<template>
  <JokiScrollArea
    type="always"
    style="position: relative; width: 100%; max-width: 400px; height: 160px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface)"
  >
    <JokiScrollAreaViewport style="width: 100%; height: 100%; overflow: auto; padding: 10px 18px 10px 12px" role="region" aria-label="Activity log">
      <JokiScrollAreaContent class="jk-stack" style="gap: 6px">
        <div v-for="row in rows" :key="row" class="jk-muted" style="font-family: var(--font-mono); font-size: 0.78rem">
          {{ row }}
        </div>
      </JokiScrollAreaContent>
    </JokiScrollAreaViewport>
    <JokiScrollAreaScrollbar
      orientation="vertical"
      style="position: absolute; top: 4px; bottom: 4px; inset-inline-end: 4px; width: 8px; border-radius: 999px; background: var(--surface2)"
    >
      <JokiScrollAreaThumb
        style="position: relative; width: 100%; height: var(--joki-scroll-area-thumb-height, 36px); transform: translateY(var(--joki-scroll-area-thumb-offset, 0px)); border-radius: 999px; background: var(--accent)"
      />
    </JokiScrollAreaScrollbar>
  </JokiScrollArea>
</template>

<script setup lang="ts" vapor>
import {
  JokiTimeline,
  JokiTimelineConnector,
  JokiTimelineDescription,
  JokiTimelineItem,
  JokiTimelineMarker,
  JokiTimelineTime,
  JokiTimelineTitle,
} from "joki-ui";
</script>

<template>
  <JokiTimeline aria-label="Release pipeline" class="jk-card jk-stack" style="gap: 14px">
    <JokiTimelineItem value="build" status="complete" class="jk-row" style="align-items: flex-start; gap: 12px">
      <JokiTimelineMarker style="width: 10px; height: 10px; margin-top: 6px; border-radius: 50%; background: var(--accent); flex: none" />
      <JokiTimelineConnector style="display: none" />
      <div>
        <JokiTimelineTitle style="font-weight: 600">Compiled Vapor bundle</JokiTimelineTitle>
        <JokiTimelineTime datetime="2027-01-01" class="jk-muted" style="display: block">09:40 UTC</JokiTimelineTime>
        <JokiTimelineDescription class="jk-muted">Zero virtual DOM runtime emitted.</JokiTimelineDescription>
      </div>
    </JokiTimelineItem>
    <JokiTimelineItem value="verify" status="current" class="jk-row" style="align-items: flex-start; gap: 12px">
      <JokiTimelineMarker style="width: 10px; height: 10px; margin-top: 6px; border-radius: 50%; background: var(--cyan); box-shadow: 0 0 8px var(--cyan); flex: none" />
      <JokiTimelineConnector style="display: none" />
      <div>
        <JokiTimelineTitle style="font-weight: 600">Running WAI-ARIA &amp; MBT checks</JokiTimelineTitle>
        <JokiTimelineTime datetime="2027-01-01" class="jk-muted" style="display: block">09:42 UTC</JokiTimelineTime>
        <JokiTimelineDescription class="jk-muted">Press ArrowUp / ArrowDown to move between events.</JokiTimelineDescription>
      </div>
    </JokiTimelineItem>
  </JokiTimeline>
</template>

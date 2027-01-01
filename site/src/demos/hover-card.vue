<script setup lang="ts" vapor>
import { JokiHoverCard, JokiHoverCardContent, JokiHoverCardTrigger } from "joki-ui";
</script>

<template>
  <JokiHoverCard :open-delay="200" :close-delay="180">
    <JokiHoverCardTrigger href="#joki-ui" class="jk-btn" @click.prevent>@joki-ui</JokiHoverCardTrigger>
    <JokiHoverCardContent class="jk-panel">
      <div class="jk-stack" style="gap: 6px; max-width: 240px">
        <strong>joki-ui</strong>
        <span class="jk-muted">53 accessible Vue 3.6 Vapor primitives backed by XState machines.</span>
        <a href="/components/">Browse catalog →</a>
      </div>
    </JokiHoverCardContent>
  </JokiHoverCard>
</template>

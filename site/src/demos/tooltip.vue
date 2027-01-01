<script setup lang="ts" vapor>
import { JokiTooltip, JokiTooltipContent, JokiTooltipTrigger } from "joki-ui";
</script>

<template>
  <div class="jk-row">
    <JokiTooltip :open-delay="200">
      <JokiTooltipTrigger class="jk-btn">Bold</JokiTooltipTrigger>
      <JokiTooltipContent class="jk-tooltip">Toggle bold (⌘B)</JokiTooltipContent>
    </JokiTooltip>
    <JokiTooltip :open-delay="200">
      <JokiTooltipTrigger class="jk-btn">Italic</JokiTooltipTrigger>
      <JokiTooltipContent class="jk-tooltip">Toggle italic (⌘I)</JokiTooltipContent>
    </JokiTooltip>
    <JokiTooltip :open-delay="200">
      <JokiTooltipTrigger class="jk-btn">Code</JokiTooltipTrigger>
      <JokiTooltipContent class="jk-tooltip">Inline code (⌘E)</JokiTooltipContent>
    </JokiTooltip>
  </div>
</template>

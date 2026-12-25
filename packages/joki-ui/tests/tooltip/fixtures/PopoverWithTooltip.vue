<script setup lang="ts">
import {
  JokiPopover,
  JokiPopoverContent,
  JokiPopoverTrigger,
  JokiTooltip,
  JokiTooltipContent,
  JokiTooltipTrigger,
} from "../../../src/index.js";
</script>

<template>
  <div style="padding: 120px">
    <JokiPopover>
      <JokiPopoverTrigger>Open popover</JokiPopoverTrigger>
      <JokiPopoverContent aria-label="Actions">
        <JokiTooltip :open-delay="0" :warm-group="null">
          <JokiTooltipTrigger>Copy link</JokiTooltipTrigger>
          <JokiTooltipContent>Copies URL to clipboard</JokiTooltipContent>
        </JokiTooltip>
      </JokiPopoverContent>
    </JokiPopover>
  </div>
</template>

<script setup lang="ts">
import { JokiTooltip, JokiTooltipContent, JokiTooltipTrigger } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly initiallyOpen?: boolean;
  }>(),
  { initiallyOpen: false },
);
</script>

<template>
  <div>
    <JokiTooltip type="label" :open="props.initiallyOpen" :open-delay="0" :warm-group="null">
      <JokiTooltipTrigger>
        <svg aria-hidden="true" width="16" height="16"><rect width="16" height="16" /></svg>
      </JokiTooltipTrigger>
      <JokiTooltipContent>Share</JokiTooltipContent>
    </JokiTooltip>

    <JokiTooltip type="description" :open-delay="0" :warm-group="null">
      <JokiTooltipTrigger>Export</JokiTooltipTrigger>
      <JokiTooltipContent>Download as CSV</JokiTooltipContent>
    </JokiTooltip>

    <JokiTooltip :open-delay="0" :warm-group="null">
      <JokiTooltipTrigger>
        <svg aria-hidden="true" width="16" height="16"><circle cx="8" cy="8" r="6" /></svg>
      </JokiTooltipTrigger>
      <JokiTooltipContent>Settings</JokiTooltipContent>
    </JokiTooltip>
  </div>
</template>

<script setup lang="ts">
import { shallowRef } from "vue";
import { JokiTooltip, JokiTooltipContent, JokiTooltipTrigger } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly mode?: "flex" | "animated" | "disabled-native" | "aria-disabled";
  }>(),
  { mode: "flex" },
);

const clicks = shallowRef(0);
</script>

<template>
  <div style="padding: 120px">
    <JokiTooltip v-if="props.mode === 'flex'" :open-delay="0" :warm-group="null">
      <JokiTooltipTrigger>Flex trigger</JokiTooltipTrigger>
      <JokiTooltipContent class="flex-tip">Flex tooltip text</JokiTooltipContent>
    </JokiTooltip>

    <JokiTooltip v-else-if="props.mode === 'animated'" :open-delay="0" :warm-group="null">
      <JokiTooltipTrigger>Animated trigger</JokiTooltipTrigger>
      <JokiTooltipContent class="animated-tip">Animated tooltip text</JokiTooltipContent>
    </JokiTooltip>

    <JokiTooltip v-else-if="props.mode === 'disabled-native'" :open-delay="0" :warm-group="null">
      <JokiTooltipTrigger disabled>Native disabled</JokiTooltipTrigger>
      <JokiTooltipContent>Cannot reach</JokiTooltipContent>
    </JokiTooltip>

    <JokiTooltip v-else :open-delay="0" :warm-group="null">
      <JokiTooltipTrigger aria-disabled="true" @click="(event: MouseEvent) => { if ((event.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true') return; clicks++; }">
        Soft disabled
      </JokiTooltipTrigger>
      <JokiTooltipContent>Unavailable right now</JokiTooltipContent>
    </JokiTooltip>
    <output data-testid="clicks">{{ clicks }}</output>
  </div>
</template>

<style>
.flex-tip {
  display: flex;
  gap: 4px;
}

.animated-tip {
  opacity: 1;
  transition: opacity 80ms linear;
}

.animated-tip[data-state="closed"] {
  opacity: 0;
}
</style>

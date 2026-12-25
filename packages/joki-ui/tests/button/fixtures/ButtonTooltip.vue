<script setup lang="ts">
import { shallowRef } from "vue";
import { JokiButton, JokiTooltip, JokiTooltipContent, JokiTooltipTrigger } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly mode?: "focusable-disabled" | "native-disabled" | "button-in-content";
  }>(),
  {
    mode: "focusable-disabled",
  },
);

const clicks = shallowRef(0);
</script>

<template>
  <div style="padding: 120px">
    <button type="button">Before</button>

    <JokiTooltip v-if="props.mode === 'focusable-disabled'" :open-delay="0" :warm-group="null">
      <JokiButton disabled focusable-when-disabled @click="clicks++">Archive</JokiButton>
      <JokiTooltipContent>Only admins can archive</JokiTooltipContent>
    </JokiTooltip>

    <JokiTooltip v-else-if="props.mode === 'native-disabled'" :open-delay="0" :warm-group="null">
      <JokiButton disabled @click="clicks++">Native disabled</JokiButton>
      <JokiTooltipContent>Cannot reach</JokiTooltipContent>
    </JokiTooltip>

    <JokiTooltip v-else :open-delay="0" :warm-group="null">
      <JokiTooltipTrigger>Info</JokiTooltipTrigger>
      <JokiTooltipContent>
        Details
        <JokiButton @click="clicks++">Inner action</JokiButton>
      </JokiTooltipContent>
    </JokiTooltip>

    <output data-testid="clicks">{{ clicks }}</output>
  </div>
</template>

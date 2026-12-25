<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiTooltip,
  JokiTooltipContent,
  JokiTooltipTrigger,
  type HoverWarmGroup,
  type PlacementOptions,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly openDelay?: number | undefined;
    readonly closeDelay?: number | undefined;
    readonly focusDelay?: number | undefined;
    readonly disabled?: boolean;
    readonly closeOnPress?: boolean;
    readonly placement?: PlacementOptions | undefined;
    readonly warmGroup?: HoverWarmGroup | null | undefined;
    readonly topSpace?: number;
  }>(),
  {
    openDelay: undefined,
    closeDelay: undefined,
    focusDelay: undefined,
    disabled: false,
    closeOnPress: true,
    placement: undefined,
    warmGroup: undefined,
    topSpace: 120,
  },
);

const boldClicks = shallowRef(0);
const italicClicks = shallowRef(0);
const saveClicks = shallowRef(0);
</script>

<template>
  <div :style="{ paddingTop: `${props.topSpace}px`, paddingLeft: '120px' }">
    <button type="button">Elsewhere</button>
    <div role="toolbar" aria-label="Formatting" style="display: inline-flex; gap: 16px; margin-left: 24px">
      <JokiTooltip
        type="label"
        :open-delay="props.openDelay"
        :close-delay="props.closeDelay"
        :focus-delay="props.focusDelay"
        :disabled="props.disabled"
        :close-on-press="props.closeOnPress"
        :placement="props.placement"
        :warm-group="props.warmGroup"
      >
        <JokiTooltipTrigger class="tip-trigger" @click="boldClicks++">
          <svg aria-hidden="true" width="16" height="16"><rect width="16" height="16" /></svg>
        </JokiTooltipTrigger>
        <JokiTooltipContent class="tip-content" style="padding: 6px 10px">Bold</JokiTooltipContent>
      </JokiTooltip>

      <JokiTooltip
        type="description"
        :open-delay="props.openDelay"
        :close-delay="props.closeDelay"
        :focus-delay="props.focusDelay"
        :disabled="props.disabled"
        :close-on-press="props.closeOnPress"
        :placement="props.placement"
        :warm-group="props.warmGroup"
      >
        <JokiTooltipTrigger class="tip-trigger" @click="italicClicks++">Italic</JokiTooltipTrigger>
        <JokiTooltipContent class="tip-content" style="padding: 6px 10px">Emphasize selection</JokiTooltipContent>
      </JokiTooltip>

      <JokiTooltip
        :open-delay="props.openDelay"
        :close-delay="props.closeDelay"
        :focus-delay="props.focusDelay"
        :disabled="props.disabled"
        :close-on-press="props.closeOnPress"
        :placement="props.placement"
        :warm-group="props.warmGroup"
      >
        <JokiTooltipTrigger class="tip-trigger" @click="saveClicks++">
          <svg aria-hidden="true" width="16" height="16"><circle cx="8" cy="8" r="6" /></svg>
        </JokiTooltipTrigger>
        <JokiTooltipContent class="tip-content" style="padding: 6px 10px">Save draft</JokiTooltipContent>
      </JokiTooltip>
    </div>
    <output data-testid="bold-clicks">{{ boldClicks }}</output>
    <output data-testid="italic-clicks">{{ italicClicks }}</output>
    <output data-testid="save-clicks">{{ saveClicks }}</output>
  </div>
</template>

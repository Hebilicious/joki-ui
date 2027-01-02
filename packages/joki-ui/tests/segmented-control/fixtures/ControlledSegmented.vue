<script setup lang="ts">
import {
  JokiSegmentedControl,
  JokiSegmentedControlIndicator,
  JokiSegmentedControlItem,
} from "../../../src/index.js";

const model = defineModel<string | null>({ default: null });
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiSegmentedControl v-model="model" name="view" aria-label="View" class="segmented">
      <JokiSegmentedControlIndicator class="indicator" />
      <JokiSegmentedControlItem value="list" class="item">List</JokiSegmentedControlItem>
      <JokiSegmentedControlItem value="grid" class="item">Grid</JokiSegmentedControlItem>
      <JokiSegmentedControlItem value="board" class="item" disabled>Board</JokiSegmentedControlItem>
      <JokiSegmentedControlItem value="calendar" class="item">Calendar</JokiSegmentedControlItem>
    </JokiSegmentedControl>
  </div>
</template>

<style scoped>
.segmented {
  position: relative;
  display: inline-flex;
  gap: 4px;
  padding: 4px;
}

.item {
  position: relative;
  padding: 6px 12px;
  border: 0;
}

.indicator {
  position: absolute;
  left: var(--joki-segmented-control-indicator-left, 0px);
  top: var(--joki-segmented-control-indicator-top, 0px);
  width: var(--joki-segmented-control-indicator-width, 0px);
  height: var(--joki-segmented-control-indicator-height, 0px);
  pointer-events: none;
}
</style>

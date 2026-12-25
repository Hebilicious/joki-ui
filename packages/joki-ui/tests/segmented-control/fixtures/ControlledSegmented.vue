<script setup lang="ts">
import {
  JokiSegmentedControl,
  JokiSegmentedControlIndicator,
  JokiSegmentedControlItem,
  type SegmentedControlOrientation,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly readonly?: boolean;
    readonly orientation?: SegmentedControlOrientation;
  }>(),
  { readonly: false, orientation: "horizontal" },
);

const model = defineModel<string | null>({ default: null });
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiSegmentedControl
      v-model="model"
      :readonly="props.readonly"
      :orientation="props.orientation"
      name="view"
      aria-label="View"
      class="segmented"
    >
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

.segmented[data-orientation="vertical"] {
  flex-direction: column;
}

.item {
  position: relative;
  padding: 6px 12px;
  border: 0;
}

.indicator {
  position: absolute;
  left: var(--joki-indicator-left, 0px);
  top: var(--joki-indicator-top, 0px);
  width: var(--joki-indicator-width, 0px);
  height: var(--joki-indicator-height, 0px);
  pointer-events: none;
}
</style>

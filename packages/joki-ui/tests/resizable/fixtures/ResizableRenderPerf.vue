<script setup lang="ts">
import { JokiResizable, JokiResizableHandle, JokiResizablePanel } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly panelCount?: number;
    readonly counters: {
      panel0Slot: number;
      panel1Slot: number;
      lastPanelSlot: number;
    };
  }>(),
  {
    panelCount: 2,
  },
);

function countPanel0(collapsed: boolean): string {
  props.counters.panel0Slot += 1;
  return collapsed ? "Collapsed" : "Open";
}

function countPanel1(size: number): string {
  props.counters.panel1Slot += 1;
  return String(Math.round(size));
}

function countLastPanel(size: number): string {
  props.counters.lastPanelSlot += 1;
  return String(Math.round(size));
}
</script>

<template>
  <JokiResizable class="perf-group" style="width: 800px; height: 200px">
    <JokiResizablePanel id="files" aria-label="Files" :default-size="30" :min-size="15" collapsible>
      <template #default="{ collapsed }">
        <span class="panel-state">{{ countPanel0(collapsed) }}</span>
      </template>
    </JokiResizablePanel>
    <JokiResizableHandle as="span" aria-label="Resize files" style="width: 4px; height: 100%">
      <template #default="{ dragging, hovering }">
        <span class="handle-state">{{ dragging ? "dragging" : hovering ? "hovering" : "idle" }}</span>
      </template>
    </JokiResizableHandle>
    <JokiResizablePanel id="editor" aria-label="Editor" :min-size="10">
      <template #default="{ size }">
        <span class="panel-size">{{ countPanel1(size) }}</span>
      </template>
    </JokiResizablePanel>
    <template v-for="n in Math.max(0, props.panelCount - 2)" :key="n">
      <JokiResizableHandle :aria-label="`Resize extra ${n}`" style="width: 2px; height: 100%" />
      <JokiResizablePanel :id="`extra-${n}`" :aria-label="`Extra ${n}`" :default-size="5" :min-size="2">
        <template #default="{ size }">
          <span :class="`extra-${n}`">{{ n === props.panelCount - 2 ? countLastPanel(size) : "" }}</span>
        </template>
      </JokiResizablePanel>
    </template>
  </JokiResizable>
</template>

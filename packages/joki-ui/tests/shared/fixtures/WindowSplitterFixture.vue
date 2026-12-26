<script setup lang="ts">
import { computed, shallowRef } from "vue";

export type SplitterFault =
  | "unnamed"
  | "ignores-direction"
  | "moves-cross-axis"
  | "inert-home-end"
  | "inert-enter"
  | "partial-enter"
  | "broken-enter-restore"
  | "disabled-tab-stop";

const props = withDefaults(
  defineProps<{
    readonly orientation?: "vertical" | "horizontal";
    readonly collapsible?: boolean;
    readonly withDisabledSecond?: boolean;
    readonly faults?: readonly SplitterFault[];
  }>(),
  {
    orientation: "vertical",
    collapsible: false,
    withDisabledSecond: false,
    faults: () => [],
  },
);

const minSize = 20;
const maxSize = 80;
const step = 5;
const size = shallowRef(40);
const restoredSize = shallowRef(40);

const has = (fault: SplitterFault) => props.faults.includes(fault);
const minAttr = computed(() => (props.collapsible ? 0 : minSize));
const label = computed(() => (has("unnamed") ? undefined : "Resize panels"));

function clampSize(next: number): number {
  if (props.collapsible && next < minSize) {
    return size.value === 0 ? (next > 0 ? minSize : 0) : 0;
  }
  return Math.min(maxSize, Math.max(minSize, next));
}

function onKeydown(event: KeyboardEvent): void {
  const verticalLine = props.orientation === "vertical";
  const rtl = !has("ignores-direction") && getComputedStyle(event.currentTarget as Element).direction === "rtl";
  const [increase, decrease] = verticalLine
    ? rtl
      ? (["ArrowLeft", "ArrowRight"] as const)
      : (["ArrowRight", "ArrowLeft"] as const)
    : (["ArrowDown", "ArrowUp"] as const);
  const crossAxis: readonly string[] = verticalLine ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];

  if (event.key === increase) {
    size.value = clampSize(size.value + step);
  } else if (event.key === decrease) {
    size.value = clampSize(size.value - step);
  } else if (has("moves-cross-axis") && crossAxis.includes(event.key)) {
    size.value = clampSize(size.value + step);
  } else if (event.key === "Home") {
    if (!has("inert-home-end")) size.value = minAttr.value;
  } else if (event.key === "End") {
    if (!has("inert-home-end")) size.value = maxSize;
  } else if (event.key === "Enter" && props.collapsible) {
    if (!has("inert-enter")) {
      if (has("partial-enter")) {
        size.value = size.value === 40 ? 45 : 40;
      } else if (size.value === 0) {
        size.value = has("broken-enter-restore") ? minSize : restoredSize.value;
      } else {
        restoredSize.value = size.value;
        size.value = 0;
      }
    }
  } else {
    return;
  }
  event.preventDefault();
}
</script>

<template>
  <div class="splitter-fixture">
    <div id="splitter-pane-1">Primary</div>
    <div
      role="separator"
      tabindex="0"
      :aria-label="label"
      :aria-orientation="props.orientation"
      aria-controls="splitter-pane-1"
      :aria-valuemin="minAttr"
      :aria-valuemax="maxSize"
      :aria-valuenow="size"
      @keydown="onKeydown"
    ></div>
    <div id="splitter-pane-2">Secondary</div>
    <template v-if="props.withDisabledSecond">
      <div
        role="separator"
        aria-label="Locked divider"
        :aria-orientation="props.orientation"
        aria-controls="splitter-pane-2"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow="50"
        aria-disabled="true"
        :tabindex="has('disabled-tab-stop') ? 0 : undefined"
      ></div>
      <div id="splitter-pane-3">Tertiary</div>
    </template>
  </div>
</template>

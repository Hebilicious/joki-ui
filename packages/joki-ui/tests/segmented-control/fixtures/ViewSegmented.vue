<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiSegmentedControl,
  JokiSegmentedControlIndicator,
  JokiSegmentedControlItem,
  type SegmentedControlOrientation,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly initial?: string | null | undefined;
    readonly defaultValue?: string | null | undefined;
    readonly controlled?: boolean;
    readonly cancel?: boolean;
    readonly disabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly readonly?: boolean;
    readonly orientation?: SegmentedControlOrientation;
    readonly followHover?: boolean;
  }>(),
  {
    initial: "list",
    defaultValue: undefined,
    controlled: true,
    cancel: false,
    disabled: false,
    fieldsetDisabled: false,
    readonly: false,
    orientation: "horizontal",
    followHover: false,
  },
);

const emit = defineEmits<{ change: [value: string | null]; submit: [view: string | null] }>();

const selected = shallowRef<string | null>(props.initial ?? null);

function onUpdate(next: string | null): void {
  emit("change", next);
  if (!props.cancel) selected.value = next;
}

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const value = new FormData(form).get("view");
  emit("submit", typeof value === "string" ? value : null);
}
</script>

<template>
  <div class="wrapper">
    <button type="button">Before</button>
    <form @submit="onSubmit">
      <fieldset :disabled="props.fieldsetDisabled">
        <JokiSegmentedControl
          :model-value="props.controlled ? selected : undefined"
          :default-value="props.defaultValue"
          :disabled="props.disabled"
          :readonly="props.readonly"
          name="view"
          :orientation="props.orientation"
          class="segmented"
          aria-label="View"
          @update:model-value="onUpdate"
        >
          <JokiSegmentedControlIndicator class="indicator" :follow-hover="props.followHover" />
          <JokiSegmentedControlItem value="list" class="item">List</JokiSegmentedControlItem>
          <JokiSegmentedControlItem value="grid" class="item">Grid</JokiSegmentedControlItem>
          <JokiSegmentedControlItem value="board" class="item" disabled>Board</JokiSegmentedControlItem>
          <JokiSegmentedControlItem value="calendar" class="item">Calendar</JokiSegmentedControlItem>
        </JokiSegmentedControl>
      </fieldset>
      <button type="submit">Save</button>
      <button type="reset">Reset</button>
    </form>
    <button type="button">After</button>
  </div>
</template>

<style scoped>
.segmented {
  position: relative;
  display: inline-flex;
  flex-direction: row;
  gap: 4px;
  padding: 4px;
}

.segmented[data-orientation="vertical"] {
  flex-direction: column;
}

.item {
  position: relative;
  z-index: 1;
  padding: 6px 12px;
  border: 0;
  background: transparent;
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

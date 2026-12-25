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
    readonly required?: boolean;
    readonly name?: string | null | undefined;
    readonly loop?: boolean;
    readonly orientation?: SegmentedControlOrientation;
    readonly followHover?: boolean;
    readonly as?: string;
  }>(),
  {
    initial: "list",
    defaultValue: undefined,
    controlled: true,
    cancel: false,
    disabled: false,
    fieldsetDisabled: false,
    readonly: false,
    required: false,
    name: "view",
    loop: true,
    orientation: "horizontal",
    followHover: false,
    as: "button",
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
  const value = props.name ? new FormData(form).get(props.name) : null;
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
          :required="props.required"
          :name="props.name ?? undefined"
          :loop="props.loop"
          :orientation="props.orientation"
          class="segmented"
          aria-label="View"
          @update:model-value="onUpdate"
        >
          <JokiSegmentedControlIndicator class="indicator" :follow-hover="props.followHover" />
          <JokiSegmentedControlItem value="list" :as="props.as" class="item">List</JokiSegmentedControlItem>
          <JokiSegmentedControlItem value="grid" :as="props.as" class="item">Grid</JokiSegmentedControlItem>
          <JokiSegmentedControlItem value="board" :as="props.as" class="item" disabled>Board</JokiSegmentedControlItem>
          <JokiSegmentedControlItem value="calendar" :as="props.as" class="item">Calendar</JokiSegmentedControlItem>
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
  left: var(--joki-indicator-left, 0px);
  top: var(--joki-indicator-top, 0px);
  width: var(--joki-indicator-width, 0px);
  height: var(--joki-indicator-height, 0px);
  pointer-events: none;
}
</style>

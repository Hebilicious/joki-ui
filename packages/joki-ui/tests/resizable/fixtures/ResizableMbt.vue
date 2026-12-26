<script setup lang="ts">
import {
  JokiResizable,
  JokiResizableHandle,
  JokiResizablePanel,
  type ResizableController,
  type ResizableLayoutChangeDetails,
  type ResizableLayoutCommitDetails,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: readonly number[] | undefined;
    readonly groupDisabled?: boolean;
    readonly handle0Disabled?: boolean;
    readonly controller?: ResizableController | undefined;
  }>(),
  {
    modelValue: undefined,
    groupDisabled: false,
    handle0Disabled: false,
    controller: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [layout: number[]];
  layoutChange: [layout: number[], details: ResizableLayoutChangeDetails];
  layoutCommit: [layout: number[], details: ResizableLayoutCommitDetails];
}>();
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiResizable
      class="mbt-root"
      style="width: 406px; height: 200px"
      :model-value="props.modelValue"
      :disabled="props.groupDisabled"
      :step="10"
      :large-step="20"
      :controller="props.controller"
      @update:model-value="emit('update:modelValue', $event)"
      @layout-change="(layout, details) => emit('layoutChange', layout, details)"
      @layout-commit="(layout, details) => emit('layoutCommit', layout, details)"
    >
      <JokiResizablePanel
        id="panel-a"
        aria-label="Panel A"
        :default-size="30"
        :min-size="20"
        :max-size="40"
        collapsible
      >
        <button type="button">Inside A</button>
      </JokiResizablePanel>
      <JokiResizableHandle
        aria-label="Handle A"
        :disabled="props.handle0Disabled"
        style="width: 3px; height: 100%"
      />
      <JokiResizablePanel id="panel-b" aria-label="Panel B" :min-size="20">
        Panel B
      </JokiResizablePanel>
      <JokiResizableHandle aria-label="Handle B" style="width: 3px; height: 100%" />
      <JokiResizablePanel
        id="panel-c"
        aria-label="Panel C"
        :default-size="30"
        :min-size="20"
        :max-size="40"
      >
        Panel C
      </JokiResizablePanel>
    </JokiResizable>
  </div>
</template>

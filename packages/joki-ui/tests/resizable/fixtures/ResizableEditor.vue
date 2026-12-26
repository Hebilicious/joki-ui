<script setup lang="ts">
import { ref } from "vue";
import {
  JokiResizable,
  JokiResizableHandle,
  JokiResizablePanel,
  type ResizableController,
  type ResizableLayoutChangeDetails,
  type ResizableLayoutCommitDetails,
  type ResizableOrientation,
  type ResizableSize,
  type ResizableStorage,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: readonly number[] | undefined;
    readonly defaultLayout?: readonly number[] | undefined;
    readonly orientation?: ResizableOrientation;
    readonly disabled?: boolean;
    readonly lockedHandle?: boolean;
    readonly step?: number;
    readonly largeStep?: number;
    readonly autoSaveId?: string | undefined;
    readonly storage?: ResizableStorage | undefined;
    readonly controller?: ResizableController | undefined;
    readonly cancelChanges?: boolean;
    readonly nested?: boolean;
    readonly showExtraPanel?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly sidebarMinSize?: ResizableSize;
    readonly previewMinSize?: ResizableSize;
    readonly width?: string;
    readonly height?: string;
    readonly customHandleAs?: string;
  }>(),
  {
    modelValue: undefined,
    defaultLayout: undefined,
    orientation: "horizontal",
    disabled: false,
    lockedHandle: false,
    step: 1,
    largeStep: 10,
    autoSaveId: undefined,
    storage: undefined,
    controller: undefined,
    cancelChanges: false,
    nested: true,
    showExtraPanel: false,
    fieldsetDisabled: false,
    sidebarMinSize: 15,
    previewMinSize: "120px",
    width: "800px",
    height: "300px",
    customHandleAs: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [layout: number[]];
  layoutChange: [layout: number[], details: ResizableLayoutChangeDetails];
  layoutCommit: [layout: number[], details: ResizableLayoutCommitDetails];
  draggingChange: [dragging: boolean];
  handleDraggingChange: [dragging: boolean];
  sidebarCollapse: [size: number];
  sidebarExpand: [size: number];
  handleKeydown: [key: string];
}>();

const rootRef = ref<InstanceType<typeof JokiResizable> | null>(null);

function handleLayoutChange(layout: number[], details: ResizableLayoutChangeDetails): void {
  if (props.cancelChanges) details.cancel();
  emit("layoutChange", layout, details);
}

defineExpose({
  api: () => rootRef.value,
});
</script>

<template>
  <div>
    <button type="button">Before</button>
    <fieldset :disabled="props.fieldsetDisabled" style="border: 0; padding: 0; margin: 0">
      <JokiResizable
        ref="rootRef"
        class="editor-group"
        :style="{ width: props.width, height: props.height }"
        :model-value="props.modelValue"
        :default-layout="props.defaultLayout"
        :orientation="props.orientation"
        :disabled="props.disabled"
        :step="props.step"
        :large-step="props.largeStep"
        :auto-save-id="props.autoSaveId"
        :storage="props.storage"
        :controller="props.controller"
        @update:model-value="emit('update:modelValue', $event)"
        @layout-change="handleLayoutChange"
        @layout-commit="(layout, details) => emit('layoutCommit', layout, details)"
        @dragging-change="emit('draggingChange', $event)"
      >
        <JokiResizablePanel
          id="sidebar"
          aria-label="Sidebar"
          :default-size="25"
          :min-size="props.sidebarMinSize"
          :max-size="40"
          collapsible
          @collapse="emit('sidebarCollapse', $event)"
          @expand="emit('sidebarExpand', $event)"
        >
          <button type="button">Sidebar action</button>
        </JokiResizablePanel>
        <JokiResizableHandle
          :as="props.customHandleAs"
          aria-label="Resize sidebar"
          :disabled="props.lockedHandle"
          style="width: 3px; height: 100%"
          @dragging-change="emit('handleDraggingChange', $event)"
          @keydown="(e: KeyboardEvent) => emit('handleKeydown', e.key)"
        />
        <JokiResizablePanel id="main" aria-label="Main" :min-size="30">
          <JokiResizable
            v-if="props.nested"
            class="nested-group"
            orientation="vertical"
            style="width: 100%; height: 100%"
          >
            <JokiResizablePanel id="code" aria-label="Code" :default-size="70" :min-size="20">
              Code
            </JokiResizablePanel>
            <JokiResizableHandle aria-label="Resize terminal" style="height: 3px; width: 100%" />
            <JokiResizablePanel id="terminal" aria-label="Terminal" :min-size="15" collapsible>
              Terminal
            </JokiResizablePanel>
          </JokiResizable>
          <div v-else>Main content</div>
        </JokiResizablePanel>
        <JokiResizableHandle aria-label="Resize preview" style="width: 3px; height: 100%" />
        <JokiResizablePanel
          id="preview"
          aria-label="Preview"
          :default-size="25"
          :min-size="props.previewMinSize"
        >
          Preview
        </JokiResizablePanel>
        <template v-if="props.showExtraPanel">
          <JokiResizableHandle aria-label="Resize extra" style="width: 3px; height: 100%" />
          <JokiResizablePanel id="extra" aria-label="Extra" :default-size="20" :min-size="10">
            Extra
          </JokiResizablePanel>
        </template>
      </JokiResizable>
    </fieldset>
    <button type="button">After</button>
  </div>
</template>

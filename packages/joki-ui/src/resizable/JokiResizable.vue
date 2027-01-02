<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import {
  RESIZABLE,
  type ResizableController,
  type ResizableLayoutChangeDetails,
  type ResizableLayoutCommitDetails,
  type ResizableOrientation,
  type ResizableState,
} from "./resizable-context.js";
import type { ResizableStorage } from "./resizable-storage.js";
import { useJokiResizable } from "./use-joki-resizable.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ResizableState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly layout?: readonly number[] | undefined;
    readonly defaultLayout?: readonly number[] | undefined;
    readonly orientation?: ResizableOrientation | undefined;
    readonly disabled?: boolean | undefined;
    readonly step?: number | undefined;
    readonly largeStep?: number | undefined;
    readonly autoSaveId?: string | undefined;
    readonly storage?: ResizableStorage | undefined;
    readonly controller?: ResizableController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    layout: undefined,
    defaultLayout: undefined,
    orientation: "horizontal",
    disabled: false,
    step: 1,
    largeStep: 10,
    autoSaveId: undefined,
    storage: undefined,
    controller: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:layout": [layout: number[]];
  layoutChange: [layout: number[], details: ResizableLayoutChangeDetails];
  layoutCommit: [layout: number[], details: ResizableLayoutCommitDetails];
  draggingChange: [dragging: boolean];
}>();

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");

const resizable = useJokiResizable({
  layout: () => props.layout,
  defaultLayout: () => props.defaultLayout,
  orientation: () => props.orientation,
  disabled: () => props.disabled,
  step: () => props.step,
  largeStep: () => props.largeStep,
  autoSaveId: () => props.autoSaveId,
  storage: () => props.storage,
  controller: () => props.controller,
  onUpdateLayout: (layout) => emit("update:layout", layout),
  onLayoutChange: (layout, details) => emit("layoutChange", layout, details),
  onLayoutCommit: (layout, details) => emit("layoutCommit", layout, details),
  onDraggingChange: (dragging) => emit("draggingChange", dragging),
});

provideFamily(RESIZABLE, resizable);

let unbind: (() => void) | undefined;

onMounted(() => {
  if (root.value !== null) {
    unbind = resizable.bindRoot(root.value);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

const bindings = computed(() =>
  mergeProps(
    {
      "data-orientation": resizable.orientation(),
      "data-state": resizable.dragging() ? "dragging" : "idle",
      "data-disabled": resizable.disabled() ? "" : undefined,
      "data-dragging": resizable.dragging() ? "" : undefined,
      style: {
        display: "flex",
        flexDirection: resizable.orientation() === "vertical" ? "column" : "row",
      },
    },
    attrs,
  ),
);

defineExpose({
  getLayout: resizable.getLayout,
  setLayout: resizable.setLayout,
  collapse: resizable.collapse,
  expand: resizable.expand,
  resize: resizable.resize,
  isCollapsed: resizable.isCollapsed,
});
</script>

<template>
  <component :is="props.as" ref="root" v-bind="bindings">
    <slot
      :orientation="resizable.orientation()"
      :disabled="resizable.disabled()"
      :dragging="resizable.dragging()"
      :layout="resizable.layout()"
    />
  </component>
</template>

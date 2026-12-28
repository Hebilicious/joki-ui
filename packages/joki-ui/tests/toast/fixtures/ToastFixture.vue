<script setup lang="ts">
import {
  JokiToast,
  JokiToastAction,
  JokiToastClose,
  JokiToastDescription,
  JokiToastRegion,
  JokiToastTitle,
  type ToastAlign,
  type ToastSide,
  type Toaster,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly toaster?: Toaster | undefined;
    readonly side?: ToastSide;
    readonly align?: ToastAlign;
    readonly maxVisible?: number;
    readonly expanded?: boolean;
    readonly shortcut?: string | null;
    readonly label?: string | undefined;
    readonly animate?: boolean;
    readonly useDefaultSlot?: boolean;
    readonly onCloseClick?: (() => void) | undefined;
  }>(),
  {
    toaster: undefined,
    side: "bottom",
    align: "end",
    maxVisible: 3,
    expanded: false,
    shortcut: "F6",
    label: undefined,
    animate: false,
    useDefaultSlot: false,
    onCloseClick: undefined,
  },
);
</script>

<template>
  <div>
    <button type="button">Before</button>
    <input type="text" aria-label="Message" />
    <button type="button">After</button>

    <JokiToastRegion
      v-if="props.useDefaultSlot"
      :toaster="props.toaster"
      :side="props.side"
      :align="props.align"
      :max-visible="props.maxVisible"
      :expanded="props.expanded"
      :shortcut="props.shortcut"
      :aria-label="props.label"
      class="toast-region"
    />
    <JokiToastRegion
      v-else
      :toaster="props.toaster"
      :side="props.side"
      :align="props.align"
      :max-visible="props.maxVisible"
      :expanded="props.expanded"
      :shortcut="props.shortcut"
      :aria-label="props.label"
      class="toast-region"
    >
      <template #default="{ toast: item }">
        <JokiToast :class="['toast-card', { 'toast-animated': props.animate }]">
          <JokiToastTitle v-if="item.title !== undefined" class="toast-title" />
          <JokiToastDescription v-if="item.description !== undefined" class="toast-description" />
          <JokiToastAction v-if="item.action !== undefined" class="toast-action" />
          <JokiToastClose class="toast-close" v-bind="props.onCloseClick ? { onClick: props.onCloseClick } : undefined">Dismiss</JokiToastClose>
        </JokiToast>
      </template>
    </JokiToastRegion>
  </div>
</template>

<style>
.toast-region {
  position: fixed;
  bottom: 16px;
  right: 16px;
}

.toast-region[data-side="top"] {
  top: 16px;
  bottom: auto;
}

.toast-card {
  width: 280px;
  padding: 16px;
  background: white;
  border: 1px solid #ccc;
}

.toast-animated[data-state="closed"] {
  animation: joki-toast-exit 120ms ease forwards;
}

@keyframes joki-toast-exit {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
</style>

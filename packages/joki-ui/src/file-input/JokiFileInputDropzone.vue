<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import {
  FILE_INPUT,
  type FileInputDropzoneTarget,
  type FileInputPasteTarget,
} from "./file-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      dragging: boolean;
      dragAccept: boolean;
      dragReject: boolean;
      disabled: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly target?: FileInputDropzoneTarget | undefined;
    readonly pasteTarget?: FileInputPasteTarget | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    target: "element",
    pasteTarget: undefined,
    as: "div",
  },
);

const attrs = useAttrs();
const fileInput = useFamily(FILE_INPUT, "JokiFileInputDropzone", "JokiFileInput");
const element = useTemplateRef<HTMLElement>("zone");
const key = useId();

const state = computed(() => fileInput.dropzoneState(key));

const bindings = computed(() =>
  mergeProps(
    {
      "data-dragging": state.value.dragging ? "" : undefined,
      "data-drag-accept": state.value.dragAccept ? "" : undefined,
      "data-drag-reject": state.value.dragReject ? "" : undefined,
      "data-disabled": state.value.disabled ? "" : undefined,
    },
    attrs,
  ),
);

let cleanup: (() => void) | undefined;

onMounted(() => {
  if (element.value === null) return;
  cleanup = fileInput.bindDropzone(element.value, key, () => ({
    target: props.target,
    pasteTarget: props.pasteTarget,
  }));
});

onBeforeUnmount(() => {
  cleanup?.();
  cleanup = undefined;
});
</script>

<template>
  <component :is="props.as" ref="zone" v-bind="bindings">
    <slot
      :dragging="state.dragging"
      :drag-accept="state.dragAccept"
      :drag-reject="state.dragReject"
      :disabled="state.disabled"
    />
  </component>
</template>

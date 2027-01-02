<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { FILE_INPUT, FILE_INPUT_ITEM } from "./file-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      file: File;
      index: number;
      disabled: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly file: File;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "div" },
);

const attrs = useAttrs();
const fileInput = useFamily(FILE_INPUT, "JokiFileInputItem", "JokiFileInput");
const element = useTemplateRef<HTMLElement>("item");

provideFamily(FILE_INPUT_ITEM, {
  file: () => props.file,
});

const index = computed(() => fileInput.value().indexOf(props.file));

const bindings = computed(() =>
  mergeProps(
    {
      role: "listitem",
      tabindex: fileInput.isActiveItem(props.file) ? 0 : -1,
      "data-disabled": fileInput.disabled() ? "" : undefined,
      onKeydown: (event: KeyboardEvent) => {
        if (element.value !== null) fileInput.itemKeydown(event, element.value, props.file);
      },
      onFocusin: () => {
        fileInput.setActiveItem(props.file);
      },
    },
    attrs,
  ),
);

let cleanup: (() => void) | undefined;

onMounted(() => {
  if (element.value !== null) {
    cleanup = fileInput.registerItem(element.value, () => props.file);
  }
});

onBeforeUnmount(() => {
  cleanup?.();
  cleanup = undefined;
});
</script>

<template>
  <component :is="props.as" ref="item" v-bind="bindings">
    <slot :file="props.file" :index="index" :disabled="fileInput.disabled()" />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { FILE_INPUT } from "./file-input-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: readonly File[];
      disabled: boolean;
      required: boolean;
      dragging: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const attrs = useAttrs();
const fileInput = useFamily(FILE_INPUT, "JokiFileInputList", "JokiFileInput");

const bindings = computed(() =>
  mergeProps(
    {
      role: "list",
      ...fileInput.formAttrs(),
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot
      :value="fileInput.value()"
      :disabled="fileInput.disabled()"
      :required="fileInput.required()"
      :dragging="fileInput.dragging()"
    />
  </component>
</template>

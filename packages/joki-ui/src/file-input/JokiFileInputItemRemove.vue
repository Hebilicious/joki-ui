<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { FILE_INPUT, FILE_INPUT_ITEM } from "./file-input-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const attrs = useAttrs();
const fileInput = useFamily(FILE_INPUT, "JokiFileInputItemRemove", "JokiFileInput");
const item = useFamily(FILE_INPUT_ITEM, "JokiFileInputItemRemove", "JokiFileInputItem");

const bindings = computed(() => {
  const isButton = props.as === "button";
  const isDisabled = fileInput.disabled();
  const file = item.file();
  return mergeProps(
    {
      type: isButton ? "button" : undefined,
      tabindex: -1,
      "aria-label": `Remove ${file.name}`,
      disabled: isButton && isDisabled ? "" : undefined,
      "data-disabled": isDisabled ? "" : undefined,
      onClick: (event: MouseEvent) => {
        if (event.defaultPrevented) return;
        fileInput.removeItem(file, event);
      },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :file="item.file()" :disabled="fileInput.disabled()" />
  </component>
</template>

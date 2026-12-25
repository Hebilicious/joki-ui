<script setup lang="ts">
import { computed, inject, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { FILE_INPUT, FILE_INPUT_ITEM } from "./file-input-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly file?: File | undefined;
    readonly as?: string;
  }>(),
  {
    file: undefined,
    as: "button",
  },
);

const attrs = useAttrs();
const fileInput = useFamily(FILE_INPUT, "JokiFileInputItemRemove", "JokiFileInput");
const item = inject(FILE_INPUT_ITEM, null);

if (props.file === undefined && item === null) {
  throw new Error("<JokiFileInputItemRemove> must be used inside <JokiFileInputItem>");
}

const resolvedFile = computed(() => props.file ?? item!.file());

const bindings = computed(() => {
  const isButton = props.as === "button";
  const isDisabled = fileInput.disabled();
  const file = resolvedFile.value;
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
    <slot :file="resolvedFile" :disabled="fileInput.disabled()" />
  </component>
</template>

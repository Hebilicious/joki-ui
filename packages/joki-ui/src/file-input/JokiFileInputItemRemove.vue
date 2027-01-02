<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { FILE_INPUT, FILE_INPUT_ITEM } from "./file-input-context.js";

defineSlots<{
  default?: (props: {
      file: File;
      disabled: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const [element, vEl] = usePolymorphicElement();
const fileInput = useFamily(FILE_INPUT, "JokiFileInputItemRemove", "JokiFileInput");
const item = useFamily(FILE_INPUT_ITEM, "JokiFileInputItemRemove", "JokiFileInputItem");

const bindings = computed(() => {
  const isDisabled = fileInput.disabled();
  const file = item.file();
  return buildActionBindings({
    as: props.as,
    element: element.value,
    disabled: isDisabled,
    tabindex: -1,
    attrs,
    extra: {
      "aria-label": `Remove ${file.name}`,
      "data-disabled": isDisabled ? "" : undefined,
    },
    onPress: (event) => {
      fileInput.removeItem(file, event);
    },
  });
});
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :file="item.file()" :disabled="fileInput.disabled()" />
  </component>
</template>

<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { TOOLBAR, type ToolbarOrientation } from "./toolbar-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const attrs = useAttrs();
const toolbar = useFamily(TOOLBAR, "JokiToolbarSeparator", "JokiToolbar");

const orientation = computed<ToolbarOrientation>(() =>
  toolbar.orientation() === "horizontal" ? "vertical" : "horizontal",
);

const separatorProps = computed(() => ({
  role: "separator",
  "aria-orientation": orientation.value,
  "data-orientation": orientation.value,
}));
</script>

<template>
  <component :is="props.as" v-bind="mergeProps(separatorProps, attrs)">
    <slot :orientation="orientation" />
  </component>
</template>

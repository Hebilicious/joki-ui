<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import type { ToolbarOrientation } from "./use-joki-toolbar.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      orientation: ToolbarOrientation;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const attrs = useAttrs();
const scope = useFamily(ROVING_SCOPE, "JokiToolbarSeparator", "JokiToolbar");

const orientation = computed<ToolbarOrientation>(() =>
  scope.orientation() === "horizontal" ? "vertical" : "horizontal",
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

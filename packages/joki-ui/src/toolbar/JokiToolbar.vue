<script setup lang="ts">
import { mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { TOOLBAR, type ToolbarOrientation } from "./toolbar-context.js";
import { useJokiToolbar } from "./use-joki-toolbar.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly orientation?: ToolbarOrientation;
    readonly loop?: boolean;
    readonly disabled?: boolean;
    readonly as?: string;
  }>(),
  {
    orientation: "horizontal",
    loop: true,
    disabled: false,
    as: "div",
  },
);
const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");

const toolbar = useJokiToolbar({
  root,
  orientation: () => props.orientation,
  loop: () => props.loop,
  disabled: () => props.disabled,
});

provideFamily(TOOLBAR, {
  orientation: toolbar.orientation,
  disabled: toolbar.disabled,
});
provideFamily(ROVING_SCOPE, toolbar.scope);

defineExpose({ focus: () => toolbar.focus() });
</script>

<template>
  <component :is="props.as" ref="root" v-bind="mergeProps(toolbar.root, attrs)">
    <slot :orientation="toolbar.orientation()" :disabled="toolbar.disabled()" />
  </component>
</template>

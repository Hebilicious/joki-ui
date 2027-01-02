<script setup lang="ts">
import { mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { useJokiToolbar, type ToolbarOrientation } from "./use-joki-toolbar.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      orientation: ToolbarOrientation;
      disabled: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly orientation?: ToolbarOrientation | undefined;
    readonly loop?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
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

provideFamily(ROVING_SCOPE, toolbar.scope);

defineExpose({ focus: () => toolbar.focus() });
</script>

<template>
  <component :is="props.as" ref="root" v-bind="mergeProps(toolbar.root, attrs)">
    <slot :orientation="toolbar.orientation()" :disabled="toolbar.disabled()" />
  </component>
</template>

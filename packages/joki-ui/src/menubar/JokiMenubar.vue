<script setup lang="ts">
import { mergeProps, useAttrs } from "vue";
import { provideFamily } from "../shared/context.js";
import { MENUBAR, type MenubarOrientation } from "./menubar-context.js";
import { useJokiMenubar } from "./use-joki-menubar.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly orientation?: MenubarOrientation | undefined;
    readonly loop?: boolean | undefined;
    readonly disabled?: boolean | undefined;
  }>(),
  {
    as: "div",
    orientation: "horizontal",
    loop: true,
    disabled: false,
  },
);
const attrs = useAttrs();
const [root, vEl] = usePolymorphicElement();

const menubar = useJokiMenubar({
  root,
  orientation: () => props.orientation,
  loop: () => props.loop,
  disabled: () => props.disabled,
});
provideFamily(MENUBAR, menubar.family);

defineExpose({ focus: () => menubar.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="mergeProps(menubar.root, attrs)">
    <slot :open="menubar.open()" />
  </component>
</template>

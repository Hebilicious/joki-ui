<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { TOOLBAR } from "./toolbar-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly as?: string;
  }>(),
  {
    disabled: false,
    as: "div",
  },
);
const attrs = useAttrs();

const toolbar = useFamily(TOOLBAR, "JokiToolbarGroup", "JokiToolbar");
const parentScope = useFamily(ROVING_SCOPE, "JokiToolbarGroup", "JokiToolbar");

const isDisabled = computed<boolean>(() => parentScope.disabled() || props.disabled);

provideFamily(ROVING_SCOPE, {
  register: parentScope.register,
  isTabStop: parentScope.isTabStop,
  remember: parentScope.remember,
  keydown: parentScope.keydown,
  orientation: parentScope.orientation,
  disabled: () => isDisabled.value,
});

const groupProps = computed(() => ({
  role: "group",
  "data-orientation": toolbar.orientation(),
  "data-disabled": isDisabled.value ? "" : undefined,
}));
</script>

<template>
  <component :is="props.as" v-bind="mergeProps(groupProps, attrs)">
    <slot :disabled="isDisabled" :orientation="toolbar.orientation()" />
  </component>
</template>

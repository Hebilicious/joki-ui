<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { ToolbarOrientation } from "./use-joki-toolbar.js";

defineSlots<{
  default?: (props: {
      disabled: boolean;
      orientation: ToolbarOrientation;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    disabled: false,
    as: "div",
  },
);
const attrs = useAttrs();
const parentScope = useFamily(ROVING_SCOPE, "JokiToolbarGroup", "JokiToolbar");

const isDisabled = computed<boolean>(() => parentScope.disabled() || props.disabled);

provideFamily(ROVING_SCOPE, {
  ...parentScope,
  disabled: () => isDisabled.value,
});

const groupProps = computed(() => ({
  role: "group",
  "data-orientation": parentScope.orientation(),
  "data-disabled": isDisabled.value ? "" : undefined,
}));
</script>

<template>
  <component :is="props.as" v-bind="mergeProps(groupProps, attrs)">
    <slot :disabled="isDisabled" :orientation="parentScope.orientation()" />
  </component>
</template>

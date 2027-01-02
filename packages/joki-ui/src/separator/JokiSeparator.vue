<script setup lang="ts">
/* Horizontal or vertical separator with an optional decorative mode.
   Follows the design of ui-sdk's separator (https://github.com/vercel-labs/ui,
   packages/core/src/components/separator/separator.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, mergeProps, useAttrs } from "vue";
import type { SeparatorOrientation } from "./separator.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      orientation: SeparatorOrientation;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly orientation?: SeparatorOrientation | undefined;
    readonly decorative?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    orientation: "horizontal",
    decorative: false,
    as: "div",
  },
);
const attrs = useAttrs();

const orientation = computed<SeparatorOrientation>(() =>
  props.orientation === "vertical" ? "vertical" : "horizontal",
);

const separatorProps = computed(() => ({
  role: props.decorative ? "none" : "separator",
  "aria-orientation": props.decorative ? undefined : orientation.value,
  "data-orientation": orientation.value,
}));
</script>

<template>
  <hr v-if="isTag(props.as, 'hr')" v-bind="mergeProps(separatorProps, attrs)" />
  <component :is="props.as" v-else v-bind="mergeProps(separatorProps, attrs)">
    <slot :orientation="orientation" />
  </component>
</template>

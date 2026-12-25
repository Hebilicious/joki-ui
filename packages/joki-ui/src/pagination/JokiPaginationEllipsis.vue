<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { PAGINATION } from "./pagination-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "span" },
);

const attrs = useAttrs();
useFamily(PAGINATION, "JokiPaginationEllipsis", "JokiPagination");

const ellipsisBindings = computed<Record<string, unknown>>(() =>
  mergeProps(
    {
      "aria-hidden": "true",
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="ellipsisBindings">
    <slot>…</slot>
  </component>
</template>

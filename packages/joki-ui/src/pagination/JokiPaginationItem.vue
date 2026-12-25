<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { PAGINATION } from "./pagination-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "li" },
);

const attrs = useAttrs();
useFamily(PAGINATION, "JokiPaginationItem", "JokiPagination");

const itemBindings = computed<Record<string, unknown>>(() =>
  mergeProps(
    {
      role: props.as.toLowerCase() === "li" ? undefined : "listitem",
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="itemBindings">
    <slot />
  </component>
</template>

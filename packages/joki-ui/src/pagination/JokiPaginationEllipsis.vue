<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { PAGINATION } from "./pagination-context.js";

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "span" },
);

useFamily(PAGINATION, "JokiPaginationEllipsis", "JokiPagination");
</script>

<template>
  <component :is="props.as" aria-hidden="true">
    <slot>…</slot>
  </component>
</template>

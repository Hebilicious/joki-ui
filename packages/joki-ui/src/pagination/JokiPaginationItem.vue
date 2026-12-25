<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { PAGINATION } from "./pagination-context.js";

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "li" },
);

useFamily(PAGINATION, "JokiPaginationItem", "JokiPagination");
</script>

<template>
  <component :is="props.as" :role="props.as.toLowerCase() === 'li' ? undefined : 'listitem'">
    <slot />
  </component>
</template>

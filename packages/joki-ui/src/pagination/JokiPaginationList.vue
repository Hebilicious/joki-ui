<script setup lang="ts">
// Explicit role="list" preserves list semantics in Safari when list-style: none is applied.
import { useFamily } from "../shared/context.js";
import { PAGINATION, type PaginationState } from "./pagination-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(props: PaginationState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "ul" },
);

const pagination = useFamily(PAGINATION, "JokiPaginationList", "JokiPagination");
</script>

<template>
  <component :is="props.as" role="list" :data-disabled="pagination.disabled.value ? '' : undefined">
    <slot
      :page="pagination.page.value"
      :pageCount="pagination.pageCount.value"
      :pageSize="pagination.pageSize.value"
      :items="pagination.items.value"
      :disabled="pagination.disabled.value"
    />
  </component>
</template>

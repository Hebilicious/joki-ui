<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { PAGINATION, type PaginationState } from "./pagination-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: PaginationState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "ul" },
);

const attrs = useAttrs();
const pagination = useFamily(PAGINATION, "JokiPaginationList", "JokiPagination");

// Explicit role="list" preserves list semantics in Safari when list-style: none is applied.
const listBindings = computed<Record<string, unknown>>(() =>
  mergeProps(
    {
      role: "list",
      "data-disabled": pagination.disabled.value ? "" : undefined,
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" v-bind="listBindings">
    <slot
      :page="pagination.page.value"
      :pageCount="pagination.pageCount.value"
      :pageSize="pagination.pageSize.value"
      :items="pagination.items.value"
      :disabled="pagination.disabled.value"
    />
  </component>
</template>

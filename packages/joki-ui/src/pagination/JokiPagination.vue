<script setup lang="ts">
import { useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import {
  PAGINATION,
  type PaginationController,
  type PaginationPageChangeDetails,
  type PaginationState,
} from "./pagination-context.js";
import { useJokiPagination } from "./use-joki-pagination.js";

defineSlots<{
  default?(props: PaginationState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly page?: number | undefined;
    readonly defaultPage?: number | undefined;
    readonly pageCount?: number | undefined;
    readonly total?: number | undefined;
    readonly pageSize?: number | undefined;
    readonly siblingCount?: number | undefined;
    readonly boundaryCount?: number | undefined;
    readonly getHref?: ((page: number) => string) | undefined;
    readonly disabled?: boolean | undefined;
    readonly controller?: PaginationController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    page: undefined,
    defaultPage: 1,
    pageCount: undefined,
    total: undefined,
    pageSize: 10,
    siblingCount: 1,
    boundaryCount: 1,
    getHref: undefined,
    disabled: false,
    controller: undefined,
    as: "nav",
  },
);

const emit = defineEmits<{
  "update:page": [page: number];
  pageChange: [page: number, details: PaginationPageChangeDetails];
}>();

const root = useTemplateRef<HTMLElement>("root");

const pagination = useJokiPagination({
  root,
  page: () => props.page,
  defaultPage: () => props.defaultPage,
  pageCount: () => props.pageCount,
  total: () => props.total,
  pageSize: () => props.pageSize,
  siblingCount: () => props.siblingCount,
  boundaryCount: () => props.boundaryCount,
  getHref: () => props.getHref,
  disabled: () => props.disabled,
  controller: () => props.controller,
  onUpdatePage: (nextPage) => {
    emit("update:page", nextPage);
  },
  onPageChange: (nextPage, details) => emit("pageChange", nextPage, details),
});

provideFamily(PAGINATION, pagination.family);

defineExpose({
  getPage: pagination.getPage,
  getPageCount: pagination.getPageCount,
  setPage: pagination.setPage,
  next: pagination.next,
  previous: pagination.previous,
  first: pagination.first,
  last: pagination.last,
});
</script>

<template>
  <component
    :is="props.as"
    ref="root"
    :role="isTag(props.as, 'nav') ? undefined : 'navigation'"
    :data-disabled="pagination.disabled.value ? '' : undefined"
  >
    <slot
      :page="pagination.page.value"
      :pageCount="pagination.pageCount.value"
      :pageSize="pagination.pageSize.value"
      :items="pagination.items.value"
      :disabled="pagination.disabled.value"
    />
  </component>
</template>

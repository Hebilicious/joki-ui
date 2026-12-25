<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { PAGINATION, type PaginationPageChangeDetails, type PaginationState } from "./pagination-context.js";
import { useJokiPagination } from "./use-joki-pagination.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: PaginationState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly page?: number | undefined;
    readonly modelValue?: number | undefined;
    readonly defaultPage?: number;
    readonly pageCount?: number | undefined;
    readonly total?: number | undefined;
    readonly pageSize?: number;
    readonly siblingCount?: number;
    readonly boundaryCount?: number;
    readonly getHref?: ((page: number) => string) | undefined;
    readonly disabled?: boolean;
    readonly as?: string;
  }>(),
  {
    page: undefined,
    modelValue: undefined,
    defaultPage: 1,
    pageCount: undefined,
    total: undefined,
    pageSize: 10,
    siblingCount: 1,
    boundaryCount: 1,
    getHref: undefined,
    disabled: false,
    as: "nav",
  },
);

const emit = defineEmits<{
  "update:page": [page: number];
  "update:modelValue": [page: number];
  pageChange: [page: number, details: PaginationPageChangeDetails];
}>();

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");

const pagination = useJokiPagination({
  root,
  page: () => props.page,
  modelValue: () => props.modelValue,
  defaultPage: () => props.defaultPage,
  pageCount: () => props.pageCount,
  total: () => props.total,
  pageSize: () => props.pageSize,
  siblingCount: () => props.siblingCount,
  boundaryCount: () => props.boundaryCount,
  getHref: () => props.getHref,
  disabled: () => props.disabled,
  onUpdatePage: (nextPage) => {
    emit("update:page", nextPage);
    emit("update:modelValue", nextPage);
  },
  onPageChange: (nextPage, details) => emit("pageChange", nextPage, details),
});

provideFamily(PAGINATION, pagination.family);

const rootBindings = computed<Record<string, unknown>>(() =>
  mergeProps(
    {
      role: props.as.toLowerCase() === "nav" ? undefined : "navigation",
      "data-disabled": pagination.disabled.value ? "" : undefined,
    },
    attrs,
  ),
);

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
  <component :is="props.as" ref="root" v-bind="rootBindings">
    <slot
      :page="pagination.page.value"
      :pageCount="pagination.pageCount.value"
      :pageSize="pagination.pageSize.value"
      :items="pagination.items.value"
      :disabled="pagination.disabled.value"
    />
  </component>
</template>

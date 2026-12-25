<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from "vue";
import {
  JokiPagination,
  JokiPaginationEllipsis,
  JokiPaginationFirst,
  JokiPaginationItem,
  JokiPaginationLast,
  JokiPaginationLink,
  JokiPaginationList,
  JokiPaginationNext,
  JokiPaginationPrevious,
  type PaginationPageChangeDetails,
} from "../../../src/index.js";

const props = defineProps<{
  readonly page: number;
  readonly total: number;
  readonly pageSize: number;
  readonly disabled: boolean;
  readonly cancelPage: number | null;
  readonly onUpdatePage?: (page: number) => void;
  readonly onReady?: (setPage: (page: number) => boolean) => void;
}>();

const lastReason = ref("");
const pagination = useTemplateRef<InstanceType<typeof JokiPagination>>("pagination");

onMounted(() => {
  if (pagination.value) {
    props.onReady?.(pagination.value.setPage);
  }
});

function handlePageChange(nextPage: number, details: PaginationPageChangeDetails) {
  if (props.cancelPage !== null && nextPage === props.cancelPage) {
    details.cancel();
    return;
  }
  lastReason.value = `${nextPage}:${details.reason}`;
}
</script>

<template>
  <div>
    <JokiPagination
      ref="pagination"
      aria-label="Results pages"
      :page="props.page"
      :total="props.total"
      :page-size="props.pageSize"
      :disabled="props.disabled"
      @update:page="(p) => props.onUpdatePage?.(p)"
      @page-change="handlePageChange"
    >
      <JokiPaginationList v-slot="{ items }">
        <JokiPaginationItem>
          <JokiPaginationFirst aria-label="First page">First</JokiPaginationFirst>
        </JokiPaginationItem>
        <JokiPaginationItem>
          <JokiPaginationPrevious aria-label="Previous page">Previous</JokiPaginationPrevious>
        </JokiPaginationItem>
        <JokiPaginationItem v-for="item in items" :key="item">
          <JokiPaginationLink v-if="typeof item === 'number'" :page="item" />
          <JokiPaginationEllipsis v-else />
        </JokiPaginationItem>
        <JokiPaginationItem>
          <JokiPaginationNext aria-label="Next page">Next</JokiPaginationNext>
        </JokiPaginationItem>
        <JokiPaginationItem>
          <JokiPaginationLast aria-label="Last page">Last</JokiPaginationLast>
        </JokiPaginationItem>
      </JokiPaginationList>
    </JokiPagination>
    <output role="status" aria-label="Last action">{{ lastReason }}</output>
  </div>
</template>

<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiPagination,
  JokiPaginationEllipsis,
  JokiPaginationItem,
  JokiPaginationLink,
  JokiPaginationList,
  JokiPaginationNext,
  JokiPaginationPrevious,
} from "joki-ui";

const page = ref(3);
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiPagination v-model:page="page" :total="120" :page-size="10" aria-label="Results pages">
      <JokiPaginationList v-slot="{ items }" class="jk-row" style="list-style: none; margin: 0; padding: 0; gap: 6px">
        <JokiPaginationItem><JokiPaginationPrevious class="jk-btn">Prev</JokiPaginationPrevious></JokiPaginationItem>
        <JokiPaginationItem v-for="item in items" :key="item">
          <JokiPaginationLink v-if="typeof item === 'number'" :page="item" class="jk-btn" style="min-width: 36px; padding: 0 8px" />
          <JokiPaginationEllipsis v-else class="jk-muted" style="padding: 0 4px" />
        </JokiPaginationItem>
        <JokiPaginationItem><JokiPaginationNext class="jk-btn">Next</JokiPaginationNext></JokiPaginationItem>
      </JokiPaginationList>
    </JokiPagination>
    <span class="jk-code-pill">page {{ page }} of 12</span>
  </div>
</template>

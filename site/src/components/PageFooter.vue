<script setup lang="ts" vapor>
import { computed } from "vue";
import { usePage } from "vaporpress/client";
import { allNavItems } from "../catalog/index.ts";

const page = usePage();
const index = computed(() => allNavItems.findIndex((item) => item.path === page.value.path));
const previous = computed(() => (index.value > 0 ? allNavItems[index.value - 1] : undefined));
const next = computed(() => (index.value >= 0 && index.value < allNavItems.length - 1 ? allNavItems[index.value + 1] : undefined));
</script>

<template>
  <nav v-if="previous || next" class="page-pager" aria-label="Page navigation" data-search-ignore>
    <a v-if="previous" class="pager-link pager-prev" :href="previous.path">
      <span class="pager-eyebrow">Previous · {{ previous.group }}</span>
      <span class="pager-title">← {{ previous.title }}</span>
    </a>
    <span v-else class="pager-spacer" />
    <a v-if="next" class="pager-link pager-next" :href="next.path">
      <span class="pager-eyebrow">Next · {{ next.group }}</span>
      <span class="pager-title">{{ next.title }} →</span>
    </a>
  </nav>
</template>

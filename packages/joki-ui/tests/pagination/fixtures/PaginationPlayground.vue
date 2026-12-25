<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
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

const props = withDefaults(
  defineProps<{
    readonly pageCount?: number | undefined;
    readonly total?: number | undefined;
    readonly pageSize?: number;
    readonly defaultPage?: number;
    readonly siblingCount?: number;
    readonly boundaryCount?: number;
    readonly disabled?: boolean;
    readonly links?: boolean;
    readonly controlled?: boolean;
    readonly controlledModel?: boolean;
    readonly freezeControlled?: boolean;
    readonly cancelPage?: number | undefined;
    readonly asNav?: string;
    readonly controlAs?: string | undefined;
    readonly keyByIndex?: boolean;
    readonly preventClick?: boolean;
  readonly extraLinkPage?: number | undefined;
  readonly jumpTo?: number;
  }>(),
  {
    pageCount: undefined,
    total: undefined,
    pageSize: 10,
    defaultPage: 1,
    siblingCount: 1,
    boundaryCount: 1,
    disabled: false,
    links: false,
    controlled: false,
    controlledModel: false,
    freezeControlled: false,
    cancelPage: undefined,
    asNav: "nav",
    controlAs: undefined,
    keyByIndex: false,
    preventClick: false,
    extraLinkPage: undefined,
    jumpTo: 7,
  },
);

const controlledPage = ref(props.defaultPage);
watch(
  () => props.defaultPage,
  (next) => {
    controlledPage.value = next;
  },
);

const lastAction = ref("");
const clickCount = ref(0);
const pagination = useTemplateRef<InstanceType<typeof JokiPagination>>("pagination");

const effectivePageCount = computed(() =>
  props.pageCount === undefined && props.total === undefined ? 10 : props.pageCount,
);

const getHref = computed(() => (props.links ? (p: number) => `#page-${p}` : undefined));

function onPageChange(nextPage: number, details: PaginationPageChangeDetails) {
  if (props.cancelPage !== undefined && nextPage === props.cancelPage) {
    details.cancel();
    return;
  }
  lastAction.value = `${nextPage}:${details.reason}`;
}

function onUpdatePage(nextPage: number) {
  if (!props.freezeControlled) {
    controlledPage.value = nextPage;
  }
}

function onControlClick(event: MouseEvent) {
  clickCount.value++;
  if (props.preventClick) {
    event.preventDefault();
  }
}

function jumpImperatively() {
  pagination.value?.setPage(props.jumpTo);
}

function stepNextImperatively() {
  pagination.value?.next();
}
</script>

<template>
  <div>
    <JokiPagination
      ref="pagination"
      aria-label="Results pages"
      :as="props.asNav"
      :page="props.controlled ? controlledPage : undefined"
      :model-value="props.controlledModel ? controlledPage : undefined"
      :default-page="props.defaultPage"
      :page-count="effectivePageCount"
      :total="props.total"
      :page-size="props.pageSize"
      :sibling-count="props.siblingCount"
      :boundary-count="props.boundaryCount"
      :get-href="getHref"
      :disabled="props.disabled"
      @update:page="onUpdatePage"
      @update:model-value="onUpdatePage"
      @page-change="onPageChange"
    >
      <JokiPaginationList v-slot="{ items, page, pageCount, pageSize }">
        <JokiPaginationItem>
          <JokiPaginationFirst :as="props.controlAs" aria-label="First page" @click="onControlClick">
            First
          </JokiPaginationFirst>
        </JokiPaginationItem>
        <JokiPaginationItem>
          <JokiPaginationPrevious :as="props.controlAs" aria-label="Previous page" @click="onControlClick">
            Previous
          </JokiPaginationPrevious>
        </JokiPaginationItem>
        <JokiPaginationItem
          v-for="(item, index) in items"
          :key="props.keyByIndex ? index : typeof item === 'number' ? item : item"
        >
          <JokiPaginationLink
            v-if="typeof item === 'number'"
            :as="props.controlAs"
            :page="item"
            @click="onControlClick"
          />
          <JokiPaginationEllipsis v-else />
        </JokiPaginationItem>
        <JokiPaginationItem v-if="props.extraLinkPage !== undefined">
          <JokiPaginationLink :page="props.extraLinkPage" aria-label="Out of range page" />
        </JokiPaginationItem>
        <JokiPaginationItem>
          <JokiPaginationNext :as="props.controlAs" aria-label="Next page" @click="onControlClick">
            Next
          </JokiPaginationNext>
        </JokiPaginationItem>
        <JokiPaginationItem>
          <JokiPaginationLast :as="props.controlAs" aria-label="Last page" @click="onControlClick">
            Last
          </JokiPaginationLast>
        </JokiPaginationItem>
        <span data-testid="meta" hidden>{{ page }}/{{ pageCount }}/{{ pageSize }}</span>
      </JokiPaginationList>
    </JokiPagination>

    <button type="button" @click="jumpImperatively">Jump to page {{ props.jumpTo }}</button>
    <button type="button" @click="stepNextImperatively">Imperative next</button>
    <output role="status" aria-label="Last action">{{ lastAction }}</output>
    <span data-testid="click-count">{{ clickCount }}</span>
  </div>
</template>

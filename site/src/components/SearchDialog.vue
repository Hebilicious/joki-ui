<script setup lang="ts" vapor>
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from "vue";
import {
  JokiCommand,
  JokiCommandEmpty,
  JokiCommandInput,
  JokiCommandItem,
  JokiCommandList,
  JokiCommandStatus,
  JokiDialog,
  JokiDialogClose,
  JokiDialogContent,
  JokiDialogTitle,
} from "joki-ui";
import { fieldValueBeforeHydration } from "vaporpress/client";
import type * as Search from "vaporpress/search";
import type { SearchResult, SiteSearch } from "vaporpress/search";
import { componentCatalog } from "../catalog/index.ts";
import { guides } from "../nav.ts";

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ open: []; close: []; go: [path: string] }>();

interface ShownResult {
  readonly id: string;
  readonly label: string;
  readonly group: string;
  readonly subtitle: string;
  readonly titleHtml: string;
}

const bar = useTemplateRef<HTMLFormElement>("bar");
const inputEl = (): HTMLInputElement | null | undefined => bar.value?.querySelector("input");
const typedBeforeHydration = fieldValueBeforeHydration("#site-search input");
const query = ref(typedBeforeHydration ?? "");
const engine = shallowRef<{ readonly sections: SiteSearch; readonly tools: typeof Search }>();
const failed = ref(false);
const searchResults = ref<readonly ShownResult[]>([]);
const searched = ref(false);
const loading = computed(() => engine.value === undefined && !failed.value && query.value.trim() !== "");

const quickItems: readonly ShownResult[] = [
  ...guides.slice(0, 4).map((g) => ({
    id: g.path,
    label: g.title,
    group: "Guide",
    subtitle: g.path,
    titleHtml: g.title,
  })),
  ...componentCatalog.slice(0, 8).map((c) => ({
    id: `/components/${c.slug}/`,
    label: c.name,
    group: "Component",
    subtitle: c.summary,
    titleHtml: c.name,
  })),
];

const results = computed<readonly ShownResult[]>(() => (query.value.trim() === "" ? quickItems : searchResults.value));

let run = 0;
const performSearch = (): void => {
  const current = ++run;
  const text = query.value.trim();
  if (text === "") {
    searchResults.value = [];
    searched.value = false;
    return;
  }
  const needle = text.toLowerCase();
  const localMatches: ShownResult[] = [];
  for (const c of componentCatalog) {
    if (
      c.name.toLowerCase().includes(needle) ||
      c.slug.includes(needle) ||
      c.parts.some((p) => p.toLowerCase().includes(needle)) ||
      c.pattern.toLowerCase().includes(needle)
    ) {
      localMatches.push({
        id: `/components/${c.slug}/`,
        label: c.name,
        group: "Component",
        subtitle: c.summary,
        titleHtml: c.name,
      });
    }
  }
  if (engine.value !== undefined) {
    const { sections, tools } = engine.value;
    const found: readonly SearchResult[] = sections.search(text, 18);
    if (current !== run) return;
    const seen = new Set<string>();
    const merged: ShownResult[] = [];
    for (const item of localMatches.slice(0, 6)) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
    }
    for (const result of found) {
      if (seen.has(result.id)) continue;
      seen.add(result.id);
      merged.push({
        id: result.id,
        label: result.title,
        group: result.titles[0] ?? (result.id.startsWith("/components/") ? "Component" : "Docs"),
        subtitle: result.titles.length > 0 ? result.titles.join(" / ") : result.id,
        titleHtml: tools.markText(result.title, result.terms),
      });
    }
    searchResults.value = merged.slice(0, 20);
    searched.value = true;
    return;
  }
  searchResults.value = localMatches.slice(0, 14);
  searched.value = false;
};

watch(query, performSearch);

const loadSearch = (): void => {
  if (engine.value !== undefined) return;
  failed.value = false;
  import("vaporpress/search")
    .then(async (tools) => ({ sections: await tools.loadSearch(), tools }))
    .then(
      (loaded) => {
        engine.value = loaded;
        performSearch();
      },
      () => {
        failed.value = true;
      },
    );
};

watch(
  () => props.open,
  async (open) => {
    if (!open) return;
    loadSearch();
    if (bar.value?.closest("dialog")?.open === true) return;
    await nextTick();
    inputEl()?.focus();
    inputEl()?.select();
  },
);

const setOpen = (open: boolean): void => (open ? emit("open") : emit("close"));
const go = (item: ShownResult): void => emit("go", item.id);
const clear = (): void => {
  query.value = "";
  inputEl()?.focus();
};
</script>

<template>
  <JokiDialog :open="props.open" @update:open="setOpen">
    <JokiDialogContent id="site-search" class="search-dialog" has-title>
      <JokiCommand :items="results" @select="go">
        <form ref="bar" class="search-bar" @submit.prevent>
          <JokiDialogTitle as="label" for="site-search-input" class="search-label">
            <svg class="search-icon" aria-hidden="true" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
            <span class="sr-only">Search documentation and components</span>
          </JokiDialogTitle>
          <JokiCommandInput
            id="site-search-input"
            v-model="query"
            class="search-input"
            type="search"
            placeholder="Search 53 components, props, ARIA patterns, guides…"
            enterkeyhint="go"
            maxlength="64"
          />
          <span v-if="loading" class="search-spinner" role="status" aria-label="Loading search index" />
          <button v-if="query !== ''" type="button" class="search-clear" aria-label="Clear query" @click="clear">×</button>
          <JokiDialogClose class="search-esc" aria-label="Close search">Esc</JokiDialogClose>
        </form>

        <JokiCommandStatus class="sr-only" />

        <JokiCommandList as="ul" class="search-results" aria-label="Search results">
          <JokiCommandItem v-for="(item, index) in results" :key="item.id" as="li" class="search-item" :index="index">
            <div class="search-item-head">
              <span class="search-item-title" v-html="item.titleHtml" />
              <span class="search-item-badge">{{ item.group }}</span>
            </div>
            <span class="search-item-sub">{{ item.subtitle }}</span>
          </JokiCommandItem>
        </JokiCommandList>

        <p v-if="failed && results.length === 0" class="search-empty">Search index failed to load. Close and try again.</p>
        <JokiCommandEmpty v-else-if="query.trim() !== '' && searched" as="p" class="search-empty">
          No results for "<strong>{{ query }}</strong>"
        </JokiCommandEmpty>

        <div class="search-hints">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>Esc</kbd> close</span>
          <span class="search-powered">Dogfooding <code>JokiDialog</code> + <code>JokiCommand</code></span>
        </div>
      </JokiCommand>
    </JokiDialogContent>
  </JokiDialog>
</template>

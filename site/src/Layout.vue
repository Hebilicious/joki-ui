<script setup lang="ts" vapor>
import { computed, ref, watch } from "vue";
import { useActorRef, useSelector } from "@xstate/vue";
import { createAsyncLogic, setup, types } from "xstate";
import {
  JokiDrawer,
  JokiDrawerClose,
  JokiDrawerContent,
  JokiDrawerTitle,
  JokiDrawerTrigger,
  JokiToast,
  JokiToastAction,
  JokiToastClose,
  JokiToastDescription,
  JokiToastRegion,
  JokiToastTitle,
  toast,
} from "joki-ui";
import { RouterView, usePage } from "vaporpress/client";
import { npmPackage, packageVersion, repository } from "./nav.ts";
import { categoryGroups } from "./catalog/index.ts";
import PageFooter from "./components/PageFooter.vue";
import SearchDialog from "./components/SearchDialog.vue";
import SiteSidebar from "./components/SiteSidebar.vue";
import TocRail from "./components/TocRail.vue";

const fetchAndCopyActor = createAsyncLogic({
  schemas: {
    input: types<{ readonly url: string }>(),
    output: types<string>(),
  },
  run: async ({ input, signal }) => {
    const response = await fetch(input.url, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const markdown = await response.text();
    if (signal.aborted) return input.url;
    await navigator.clipboard.writeText(markdown);
    return input.url;
  },
});

const copyMarkdownMachine = setup({
  schemas: {
    context: types<{ readonly url: string | null }>(),
    events: {
      COPY: types<{ readonly url: string }>(),
      RESET: types<{}>(),
    },
  },
  actors: {
    fetchAndCopy: fetchAndCopyActor,
  },
  actions: {
    notifyCopied: ({ context }: { readonly context: { readonly url: string | null } }) => {
      toast.success("Copied Markdown", {
        description: `${context.url ?? "/index.md"} is on your clipboard.`,
        duration: 2400,
      });
    },
    notifyCopyFailed: () => {
      toast.error("Copy failed", {
        description: "Open the raw .md link directly.",
        duration: 3000,
      });
    },
  },
}).createMachine({
  id: "copyMarkdown" as const,
  initial: "idle",
  context: { url: null },
  on: {
    RESET: () => ({ target: ".idle", context: { url: null } }),
  },
  states: {
    idle: {
      on: {
        COPY: ({ event }) => ({ target: "copying", context: { url: event.url } }),
      },
    },
    copying: {
      on: {
        COPY: ({ event }) => ({ target: "copying", reenter: true, context: { url: event.url } }),
      },
      invoke: {
        src: "fetchAndCopy",
        input: ({ context }) => ({ url: context.url ?? "/index.md" }),
        onDone: (args, enq) => {
          const nextContext = { url: args.event.output };
          enq(args.actions.notifyCopied, { ...args, context: nextContext });
          return { target: "copied", context: nextContext };
        },
        onError: (args, enq) => {
          enq(args.actions.notifyCopyFailed, args);
          return { target: "idle", context: { url: null } };
        },
      },
    },
    copied: {
      after: {
        2000: () => ({ target: "idle", context: { url: null } }),
      },
      on: {
        COPY: ({ event }) => ({ target: "copying", context: { url: event.url } }),
      },
    },
  },
});

const page = usePage();
const isHome = computed(() => page.value.path === "/");
const isComponents = computed(() => page.value.path.startsWith("/components/"));
const isCatalog = computed(() => page.value.path === "/components/");
const isDocs = computed(() => page.value.path.startsWith("/docs/"));

const isDocsShell = computed(() => isComponents.value || isDocs.value);
const category = computed(() => categoryGroups.find((group) => group.meta.id === page.value.frontmatter.category)?.meta);

const searchOpen = ref(false);
const drawerOpen = ref(false);
const copyActor = useActorRef(copyMarkdownMachine);
const copiedMd = useSelector(copyActor, (snapshot) => snapshot.matches("copied"));
const copyingMd = useSelector(copyActor, (snapshot) => snapshot.matches("copying"));

watch(
  () => page.value.path,
  () => {
    drawerOpen.value = false;
    copyActor.send({ type: "RESET" });
  },
);

const markdownHref = computed(() => {
  const path = page.value.path;
  if (path === "/") return "/index.md";
  return path.endsWith("/") ? `${path}index.md` : `${path}/index.md`;
});

const navigateFromSearch = (path: string): void => {
  searchOpen.value = false;
  if (typeof window !== "undefined") {
    const link = document.createElement("a");
    link.href = path;
    document.body.append(link);
    link.click();
    link.remove();
  }
};

const copyPageMarkdown = (): void => {
  copyActor.send({ type: "COPY", url: markdownHref.value });
};
</script>

<template>
  <a class="skip-link" href="#content">Skip to content</a>

  <header class="site-header">
    <div class="header-inner">
      <div class="header-left">
        <JokiDrawer v-model:open="drawerOpen" side="left">
          <JokiDrawerTrigger class="mobile-menu-btn" aria-label="Open navigation">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </JokiDrawerTrigger>
          <JokiDrawerContent class="mobile-drawer" has-title>
            <div class="mobile-drawer-head">
              <JokiDrawerTitle class="mobile-drawer-title">Navigation</JokiDrawerTitle>
              <JokiDrawerClose class="mobile-drawer-close" aria-label="Close navigation">×</JokiDrawerClose>
            </div>
            <div class="mobile-drawer-body">
              <nav class="section-switch" aria-label="Sections" @click="drawerOpen = false">
                <a href="/docs/" :aria-current="isDocs ? 'true' : undefined">Docs</a>
                <a href="/components/" :aria-current="isComponents ? 'true' : undefined">Components</a>
              </nav>
              <SiteSidebar v-if="drawerOpen && isDocsShell" :components="isComponents" @navigate="drawerOpen = false" />
            </div>
          </JokiDrawerContent>
        </JokiDrawer>

        <a class="brand" href="/" aria-label="joki-ui — State-machine-driven headless components for pure Vue Vapor">
          <img src="/favicon.svg" alt="" width="32" height="32" />
          <span class="brand-name">joki-ui</span>
          <span class="brand-ver">v{{ packageVersion }}</span>
        </a>
      </div>

      <nav class="header-nav" aria-label="Primary">
        <a href="/docs/" class="nav-link" :aria-current="isDocs ? 'true' : undefined">Docs</a>
        <a href="/components/" class="nav-link" :aria-current="isComponents ? 'true' : undefined">Components</a>
      </nav>

      <div class="header-tools">
        <button type="button" class="search-trigger" aria-label="Search documentation and components" aria-keyshortcuts="Meta+k Control+k" @click="searchOpen = true">
          <svg class="search-trigger-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <span class="search-trigger-text">Search…</span>
          <kbd class="search-trigger-kbd">⌘ K</kbd>
        </button>

        <button type="button" class="icon-toggle theme-toggle" data-theme-toggle title="Toggle color theme">
          <span class="to-light">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
            <span class="sr-only">Switch to light theme</span>
          </span>
          <span class="to-dark">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
            </svg>
            <span class="sr-only">Switch to dark theme</span>
          </span>
        </button>

        <a :href="repository" class="nav-icon-link" target="_blank" rel="noopener noreferrer" aria-label="GitHub repository">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.14c-3.2.69-3.88-1.36-3.88-1.36-.52-1.32-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.18 1.77 1.18 1.03 1.76 2.7 1.25 3.36.95.1-.74.4-1.25.73-1.54-2.55-.29-5.23-1.27-5.23-5.68 0-1.25.44-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .96-.31 3.16 1.17a10.9 10.9 0 0 1 5.75 0c2.19-1.48 3.16-1.17 3.16-1.17.62 1.58.23 2.75.11 3.04.73.8 1.18 1.83 1.18 3.08 0 4.42-2.69 5.38-5.25 5.67.41.35.78 1.06.78 2.14v3.16c0 .31.21.67.8.55A11.5 11.5 0 0 0 12 .7Z" />
          </svg>
        </a>
      </div>
    </div>
  </header>

  <div v-if="isHome" class="home-shell">
    <main id="content" tabindex="-1">
      <RouterView />
    </main>
  </div>

  <div v-else class="docs-shell" :class="{ 'has-sidebar': isDocsShell, 'catalog-shell': isCatalog }">
    <aside v-if="isDocsShell" class="desktop-sidebar">
      <SiteSidebar :components="isComponents" />
    </aside>

    <main id="content" class="docs-main" :data-search="isDocsShell ? '' : undefined" tabindex="-1">
      <div v-if="isDocsShell" class="agent-bar" data-search-ignore>
        <div class="agent-bar-meta">
          <span v-if="isCatalog">Component library</span>
          <a v-else :href="isComponents ? '/components/' : '/docs/'">{{ isComponents ? "Components" : "Docs" }}</a>
          <template v-if="category">
            <span aria-hidden="true">/</span>
            <a :href="`/components/#${category.id}`">{{ category.shortLabel }}</a>
          </template>
        </div>
        <div class="agent-bar-actions">
          <button type="button" class="agent-btn" :aria-busy="copyingMd || undefined" @click="copyPageMarkdown">
            <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="8" y="8" width="13" height="13" rx="2" />
              <path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1" />
            </svg>
            {{ copiedMd ? "Copied" : copyingMd ? "Copying…" : "Copy" }}<span class="md-label"> Markdown</span>
          </button>
          <a :href="markdownHref" class="agent-btn" target="_blank" rel="noopener noreferrer" aria-label="View Markdown source">.md ↗</a>
        </div>
      </div>

      <article class="prose">
        <RouterView />
      </article>

      <PageFooter v-if="isDocsShell" />
    </main>

    <aside v-if="isDocsShell && !isCatalog" class="desktop-toc">
      <TocRail />
    </aside>
  </div>

  <footer class="site-footer">
    <div class="footer-inner">
      <a class="footer-brand" href="/">
        <img src="/favicon.svg" alt="" width="22" height="22" />
        <span>joki-ui</span>
      </a>
      <nav class="footer-links" aria-label="Resources">
        <a href="/llms.txt">llms.txt</a>
        <a href="/llms-full.txt">llms-full.txt</a>
        <a href="/docs/agents/">MCP</a>
        <a :href="npmPackage" target="_blank" rel="noopener noreferrer">npm</a>
        <a :href="`${repository}/blob/main/LICENSE`" target="_blank" rel="noopener noreferrer">MIT</a>
      </nav>
    </div>
  </footer>

  <SearchDialog :open="searchOpen" @open="searchOpen = true" @close="searchOpen = false" @go="navigateFromSearch" />

  <JokiToastRegion class="site-toast-region" side="bottom" align="end" v-slot="{ toast: item }">
    <JokiToast class="site-toast" :data-type="item.type">
      <div class="site-toast-body">
        <JokiToastTitle class="site-toast-title" />
        <JokiToastDescription v-if="item.description" class="site-toast-desc" />
      </div>
      <div class="site-toast-actions">
        <JokiToastAction v-if="item.action" class="site-toast-action" />
        <JokiToastClose class="site-toast-close" aria-label="Dismiss notification">×</JokiToastClose>
      </div>
    </JokiToast>
  </JokiToastRegion>
</template>

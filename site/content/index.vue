<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiTabs, JokiTabsList, JokiTabsPanel, JokiTabsTab } from "joki-ui";
import HeroWorkbench from "../src/components/HeroWorkbench.vue";
import TopLayerCompare from "../src/components/TopLayerCompare.vue";
import { categoryGroups } from "../src/catalog/index.ts";

defineOptions({
  __page: {
    title: "joki-ui — Accessible, unstyled components for Vue Vapor",
    description:
      "53 accessible, unstyled Vue 3.6 Vapor component families (265 parts) on the browser's native top layer, backed by XState and WAI-ARIA patterns.",
    frontmatter: {},
    headings: [],
  },
});

const activeCategory = ref(categoryGroups[0]?.meta.id ?? "overlays");
</script>

<template>
  <div class="home-wrap">
    <section class="hero-band">
      <div class="hero-copy">
        <p class="hero-kicker">VUE 3.6 VAPOR · 53 FAMILIES · 265 PARTS · XSTATE</p>
        <h1 class="hero-title">
          Accessible UI on the <span class="hero-accent">native top layer.</span>
        </h1>
        <p class="hero-sub">
          Unstyled Vue Vapor primitives with zero virtual DOM, WAI-ARIA keyboard &amp; focus wiring, SSR pre-hydration
          (<code>joki-ui/early</code>), Nuxt auto-imports, and Effect v4 integration.
        </p>

        <div class="hero-actions">
          <a href="/components/" class="hero-cta-primary">Browse 53 Components →</a>
          <a href="/docs/" class="hero-cta-secondary">Quick Start</a>
          <button type="button" class="install-pill" aria-label="Copy install command">
            <code>pnpm add joki-ui vue xstate @xstate/vue</code>
            <span class="install-copy">Copy</span>
          </button>
        </div>

        <dl class="hero-stats">
          <div>
            <dt>Core size</dt>
            <dd>~7 kB gzip</dd>
          </div>
          <div>
            <dt>Catalog</dt>
            <dd>53 families · 265 parts</dd>
          </div>
          <div>
            <dt>Virtual DOM</dt>
            <dd>0 bytes</dd>
          </div>
        </dl>
      </div>

      <HeroWorkbench />
    </section>

    <TopLayerCompare />

    <section class="catalog-band" aria-label="Component catalog">
      <div class="catalog-head">
        <div>
          <p class="section-eyebrow">53 ACCESSIBLE COMPONENT FAMILIES</p>
          <h2 class="section-title">Every primitive, live and inspectable.</h2>
        </div>
        <a href="/components/" class="view-all-link">View full catalog →</a>
      </div>

      <JokiTabs v-model="activeCategory" class="home-cat-tabs">
        <JokiTabsList class="home-cat-list" aria-label="Component categories">
          <JokiTabsTab
            v-for="group in categoryGroups"
            :key="group.meta.id"
            :value="group.meta.id"
            class="home-cat-tab"
          >
            <span>{{ group.meta.shortLabel }}</span>
            <span class="home-cat-count">{{ group.items.length }}</span>
          </JokiTabsTab>
        </JokiTabsList>

        <JokiTabsPanel
          v-for="group in categoryGroups"
          :key="group.meta.id"
          :value="group.meta.id"
          class="home-cat-panel"
        >
          <div class="home-cat-grid">
            <a
              v-for="item in group.items"
              :key="item.slug"
              :href="`/components/${item.slug}/`"
              class="home-comp-card"
            >
              <div class="home-comp-top">
                <span class="home-comp-name">{{ item.name }}</span>
                <span class="home-comp-parts">{{ item.parts.length }} {{ item.parts.length === 1 ? "part" : "parts" }}</span>
              </div>
              <p class="home-comp-desc">{{ item.summary }}</p>
              <span class="home-comp-pattern">{{ item.pattern }}</span>
            </a>
          </div>
        </JokiTabsPanel>
      </JokiTabs>
    </section>

    <section class="pillars-band" aria-label="Platform integrations and agent access">
      <div class="pillars-grid">
        <a href="/docs/early/" class="pillar-card">
          <span class="pillar-kicker">joki-ui/early</span>
          <h3>Answer before hydration</h3>
          <p>1.3 kB inline DOM helpers that open dialogs and switch tabs before Vue even loads, then hand off cleanly.</p>
        </a>
        <a href="/docs/nuxt/" class="pillar-card">
          <span class="pillar-kicker">joki-ui/nuxt</span>
          <h3>Zero-config Nuxt module</h3>
          <p>Auto-imports all 265 <code>Joki*</code> parts at priority -1 and enables Nuxt Vue Vapor interop with zero CSS.</p>
        </a>
        <a href="/docs/effect/" class="pillar-card">
          <span class="pillar-kicker">joki-ui/effect</span>
          <h3>First-class Effect v4</h3>
          <p>Typed <code>Cause&lt;E&gt;</code> errors, fiber interruption on close, <code>TestClock</code> debounce, and atom bridges.</p>
        </a>
        <a href="/docs/agents/" class="pillar-card pillar-agent">
          <span class="pillar-kicker">FOR AI AGENTS</span>
          <h3>llms.txt · .md · MCP</h3>
          <p>Every component page ships clean Markdown, <code>Accept: text/markdown</code>, <code>/llms.txt</code>, and an MCP server at <code>/mcp</code>.</p>
        </a>
      </div>
    </section>
  </div>
</template>

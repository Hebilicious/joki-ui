<script setup lang="ts" vapor>
import HeroWorkbench from "../src/components/HeroWorkbench.vue";
import TopLayerCompare from "../src/components/TopLayerCompare.vue";
import { repository } from "../src/nav.ts";
import "../src/home.css";

defineOptions({
  __page: {
    title: "joki-ui — State-machine-driven headless UI for pure Vue Vapor",
    description: "A state-machine-driven, headless component library for pure Vue 3.6 Vapor. 53 accessible families and 265 tree-shakeable parts, with XState v6 state machines for stateful interactions.",
    frontmatter: {},
    headings: [],
  },
});
</script>

<template>
  <div class="hero">
    <svg class="flow" viewBox="0 0 1200 640" fill="none" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="river" x1="0" y1="1" x2="1" y2="0">
          <stop stop-color="var(--accent)" stop-opacity="0" />
          <stop offset=".36" stop-color="var(--accent)" />
          <stop offset=".8" stop-color="var(--accent)" />
          <stop offset="1" stop-color="var(--cyan)" stop-opacity=".4" />
        </linearGradient>
      </defs>
      <path
        v-for="n in 38"
        :key="n"
        :d="`M0 ${510 + n * 6} C380 ${830 - n * 13} 408 ${100 + n * 14} 735 ${328 + n * 6} S995 ${-140 + n * 10} 1230 ${20 + n * 6}`"
        stroke="url(#river)"
      />
    </svg>
    <div class="home-container hero-inner">
      <div class="hero-copy">
        <p class="eyebrow">
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="5" cy="12" r="3" /><circle cx="19" cy="5" r="3" /><circle cx="19" cy="19" r="3" />
            <path d="M8 12c5 0 3-7 8-7M8 12c5 0 3 7 8 7" />
          </svg>
          State-machine driven
        </p>
        <h1>Headless UI for<br />pure <em>Vue Vapor.</em></h1>
        <p class="hero-lead">
          53 accessible component families with XState v6 state machines for stateful interactions. You own the markup and styles. Vue 3.6 compiles straight to the DOM.
        </p>
        <div class="hero-actions">
          <a class="jk-btn jk-btn-primary" href="/docs/">
            Get started
            <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
          </a>
          <a class="jk-btn" href="/components/">
            <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            Components
          </a>
        </div>
        <button type="button" class="install-pill" aria-label="Copy install command">
          <code>pnpm add joki-ui vue xstate @xstate/vue</code>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="8" y="8" width="13" height="13" rx="2" />
            <path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1" />
          </svg>
          <span role="status">Copy</span>
        </button>
      </div>
      <HeroWorkbench />
    </div>
  </div>

  <div class="home-container">
    <section class="features" aria-label="Why joki-ui">
      <div>
        <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2" y="4" width="7" height="6" rx="1.5" /><rect x="15" y="14" width="7" height="6" rx="1.5" />
          <path d="M9 7h7a2 2 0 0 1 2 2v2m-2.5-2.5L18 11l2.5-2.5M15 17H8a2 2 0 0 1-2-2v-2m2.5 2.5L6 13l-2.5 2.5" />
        </svg>
        <h2>Explicit state machines</h2>
        <p>XState v6 models keyboard, focus and pointer interactions. Model-based tests exercise WAI-ARIA behavior in real Chromium.</p>
        <a class="text-link" :href="`${repository}/tree/main/packages/joki-ui/tests`">Browse tests <span aria-hidden="true">↗</span></a>
      </div>
      <div>
        <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 3 14h8l-1 8L21 9h-9z" /></svg>
        <h2>Zero virtual DOM</h2>
        <p>Vapor binds directly to DOM nodes. Each of the 265 parts tree-shakes independently, with no <code>asChild</code> or <code>cloneVNode</code>.</p>
        <a class="text-link" href="/docs/#server-rendering-and-tree-shaking">How it compiles <span aria-hidden="true">→</span></a>
      </div>
      <div>
        <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5" />
        </svg>
        <h2>Native top layer</h2>
        <p>Popovers and dialogs escape clipping and stacking contexts while staying in the DOM where you placed them. No portals or Teleport.</p>
        <a class="text-link" href="#top-layer">Try it live <span aria-hidden="true">↓</span></a>
      </div>
    </section>
    <TopLayerCompare id="top-layer" />
    <section class="home-section integrations">
      <div>
        <p class="eyebrow">Integrations</p>
        <h2>Import just what you use.</h2>
        <p>
          The core adds <a :href="`${repository}/tree/main/packages/joki-ui#size-against-ui-sdk`">about 7 kB gzipped</a>
          for a popover and select, excluding Vue and XState. Add integrations through separate entry points.
        </p>
      </div>
      <div class="entry-list">
        <a href="/docs/early/">
          <code>joki-ui/early</code>
          <span>Open dialogs and select tabs before hydration.</span>
        </a>
        <a href="/docs/nuxt/">
          <code>joki-ui/nuxt</code>
          <span>Enable Vapor and auto-import all 265 parts in Nuxt.</span>
        </a>
        <a href="/docs/effect/">
          <code>joki-ui/effect</code>
          <span>Run Effect v4 tasks with typed errors and cancellation.</span>
        </a>
        <a href="/docs/agents/">
          <code>Agent docs</code>
          <span>Read .md pages, llms.txt or llms-full.txt, or connect to /mcp.</span>
        </a>
      </div>
    </section>
  </div>
</template>

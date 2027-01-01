<script setup lang="ts" vapor>
import { categoryGroups, componentCatalog } from "../../src/catalog/index.ts";

defineOptions({
  __page: {
    title: "Components",
    description: "Explore 53 headless component families and 265 individually tree-shakeable parts for Vue Vapor.",
    frontmatter: {},
    headings: categoryGroups.map(({ meta }) => ({ level: 2, slug: meta.id, title: meta.label })),
  },
});
</script>

<template>
  <h1>Components</h1>
  <p>Explore {{ componentCatalog.length }} families of headless Vue Vapor components. Try each example, inspect its source and see how to style every state.</p>

  <nav class="catalog-jumps" aria-label="Jump to a category" data-search-ignore>
    <a v-for="{ meta, items } in categoryGroups" :key="meta.id" :href="`#${meta.id}`">
      {{ meta.shortLabel }} <span>{{ items.length }}</span>
    </a>
  </nav>

  <section v-for="group in categoryGroups" :key="group.meta.id" class="catalog-section">
    <h2 :id="group.meta.id">{{ group.meta.label }}</h2>
    <ul class="catalog-cards">
      <li v-for="item in group.items" :key="item.slug">
        <a :href="`/components/${item.slug}/`" class="catalog-card">
          <strong>{{ item.name }}</strong>
          <span class="sr-only"> — </span>
          <span>{{ item.summary }}</span>
          <small data-search-ignore>{{ item.parts.length }} {{ item.parts.length === 1 ? "part" : "parts" }}</small>
        </a>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts" vapor>
import { computed, ref } from "vue";
import { categoryGroups, componentCatalog } from "../../src/catalog/index.ts";

defineOptions({
  __page: {
    title: "Components",
    description: "Browse all 53 accessible, unstyled Vue Vapor component families (265 exported parts) in joki-ui.",
    frontmatter: {},
    headings: categoryGroups.map((g) => ({ level: 2, slug: g.meta.id, title: g.meta.label })),
  },
});

const query = ref("");
const filteredGroups = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return categoryGroups;
  return categoryGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.slug.includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.pattern.toLowerCase().includes(q) ||
          item.parts.some((p) => p.toLowerCase().includes(q)),
      ),
    }))
    .filter((group) => group.items.length > 0);
});

const totalVisible = computed(() => filteredGroups.value.reduce((acc, g) => acc + g.items.length, 0));
</script>

<template>
  <h1>Components</h1>
  <p>
    Every exported family in <strong>joki-ui</strong> ({{ componentCatalog.length }} families, 265 <code>Joki*</code>
    parts). Each page ships a live interactive Vue Vapor example, minimal code, API tables, keyboard map, and raw
    <code>.md</code> for agents.
  </p>

  <div class="catalog-filter-bar" data-search-ignore>
    <input
      v-model="query"
      type="search"
      class="jk-input"
      placeholder="Filter by component name, Joki* part, or ARIA pattern…"
      aria-label="Filter components"
    />
    <span class="catalog-count-pill">{{ totalVisible }} / {{ componentCatalog.length }}</span>
  </div>

  <section v-for="group in filteredGroups" :key="group.meta.id" class="catalog-section">
    <h2 :id="group.meta.id">{{ group.meta.label }}</h2>
    <p>{{ group.meta.description }}</p>
    <div class="catalog-cards">
      <a v-for="item in group.items" :key="item.slug" :href="`/components/${item.slug}/`" class="catalog-card">
        <div class="catalog-card-head">
          <span class="catalog-card-title">{{ item.name }}</span>
          <span class="catalog-card-parts">{{ item.parts.length }} {{ item.parts.length === 1 ? "part" : "parts" }}</span>
        </div>
        <p class="catalog-card-desc">{{ item.summary }}</p>
        <div class="catalog-card-foot">
          <span class="catalog-card-pattern">{{ item.pattern }}</span>
          <code class="catalog-card-root">{{ item.parts[0] }}</code>
        </div>
      </a>
    </div>
  </section>

  <p v-if="filteredGroups.length === 0">No components match "{{ query }}".</p>
</template>

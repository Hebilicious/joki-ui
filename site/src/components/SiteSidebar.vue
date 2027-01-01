<script setup lang="ts" vapor>
import { computed, ref } from "vue";
import { usePage } from "vaporpress/client";
import { categoryGroups } from "../catalog/index.ts";
import { guides } from "../nav.ts";

const emit = defineEmits<{ navigate: [] }>();
const page = usePage();
const filter = ref("");

const normalizedFilter = computed(() => filter.value.trim().toLowerCase());

const visibleGuides = computed(() => {
  const q = normalizedFilter.value;
  if (!q) return guides;
  return guides.filter((g) => g.title.toLowerCase().includes(q) || g.path.toLowerCase().includes(q));
});

const visibleGroups = computed(() => {
  const q = normalizedFilter.value;
  return categoryGroups
    .map((group) => ({
      ...group,
      items: q
        ? group.items.filter(
            (item) =>
              item.name.toLowerCase().includes(q) ||
              item.slug.includes(q) ||
              item.parts.some((p) => p.toLowerCase().includes(q)) ||
              item.pattern.toLowerCase().includes(q),
          )
        : group.items,
    }))
    .filter((group) => group.items.length > 0);
});
</script>

<template>
  <nav class="sidebar-nav" aria-label="Documentation and components">
    <div class="sidebar-filter-wrap">
      <input
        v-model="filter"
        type="search"
        class="sidebar-filter"
        placeholder="Filter 53 components…"
        aria-label="Filter components and guides"
      />
    </div>

    <div v-if="visibleGuides.length > 0" class="sidebar-group">
      <p class="sidebar-heading">Guides</p>
      <ul class="sidebar-list">
        <li v-for="item in visibleGuides" :key="item.path">
          <a
            :href="item.path"
            class="sidebar-link"
            :aria-current="page.path === item.path ? 'page' : undefined"
            @click="emit('navigate')"
          >
            {{ item.title }}
          </a>
        </li>
      </ul>
    </div>

    <div class="sidebar-group">
      <p class="sidebar-heading">
        <a
          href="/components/"
          class="sidebar-heading-link"
          :aria-current="page.path === '/components/' ? 'page' : undefined"
          @click="emit('navigate')"
        >
          All Components (53)
        </a>
      </p>
    </div>

    <div v-for="group in visibleGroups" :key="group.meta.id" class="sidebar-group">
      <p class="sidebar-heading">
        <span>{{ group.meta.shortLabel }}</span>
        <span class="sidebar-count">{{ group.items.length }}</span>
      </p>
      <ul class="sidebar-list">
        <li v-for="item in group.items" :key="item.slug">
          <a
            :href="`/components/${item.slug}/`"
            class="sidebar-link"
            :aria-current="page.path === `/components/${item.slug}/` ? 'page' : undefined"
            @click="emit('navigate')"
          >
            {{ item.name }}
          </a>
        </li>
      </ul>
    </div>

    <p v-if="visibleGuides.length === 0 && visibleGroups.length === 0" class="sidebar-empty">
      No matching pages.
    </p>
  </nav>
</template>

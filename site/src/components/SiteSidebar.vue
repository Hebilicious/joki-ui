<script setup lang="ts" vapor>
import { usePage } from "vaporpress/client";
import { categoryGroups, componentCatalog } from "../catalog/index.ts";
import { guides } from "../nav.ts";

defineProps<{ components: boolean }>();
const emit = defineEmits<{ navigate: [] }>();
const page = usePage();
</script>

<template>
  <nav class="sidebar-nav" :aria-label="components ? 'Components' : 'Guides'">
    <template v-if="components">
      <a
        class="sidebar-link sidebar-index"
        href="/components/"
        :aria-current="page.path === '/components/' ? 'page' : undefined"
        @click="emit('navigate')"
      >
        All components
        <span class="sidebar-count">{{ componentCatalog.length }}</span>
      </a>
      <div v-for="group in categoryGroups" :key="group.meta.id" class="sidebar-group">
        <p class="sidebar-heading">{{ group.meta.shortLabel }}</p>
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
    </template>
    <div v-else class="sidebar-group">
      <p class="sidebar-heading">Guides</p>
      <ul class="sidebar-list">
        <li v-for="item in guides" :key="item.path">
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
  </nav>
</template>

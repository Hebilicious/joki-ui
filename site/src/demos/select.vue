<script setup lang="ts" vapor>
import { computed, ref } from "vue";
import {
  JokiSelect,
  JokiSelectContent,
  JokiSelectList,
  JokiSelectOption,
  JokiSelectSearch,
  JokiSelectTrigger,
} from "joki-ui";

const all = [
  { value: "vapor", label: "Vue 3.6 Vapor" },
  { value: "nuxt", label: "Nuxt 4" },
  { value: "vite", label: "Vite 8" },
  { value: "xstate", label: "XState v6" },
] as const;

const selected = ref<string | null>("vapor");
const query = ref("");
const visible = computed(() =>
  all.filter((item) => item.label.toLowerCase().includes(query.value.trim().toLowerCase())),
);
const chosen = computed(() => all.find((item) => item.value === selected.value));
</script>

<template>
  <JokiSelect v-model="selected" :items="visible" searchable @open-change="query = ''">
    <JokiSelectTrigger class="jk-btn" style="min-width: 220px; justify-content: space-between" aria-label="Framework">
      <span>{{ chosen?.label }}</span>
      <span aria-hidden="true">▾</span>
    </JokiSelectTrigger>
    <JokiSelectContent class="jk-panel">
      <JokiSelectSearch v-model="query" class="jk-input" style="margin-bottom: 6px" placeholder="Filter…" aria-label="Filter frameworks" />
      <JokiSelectList aria-label="Framework">
        <JokiSelectOption v-for="(opt, index) in visible" :key="opt.value" :index="index" class="jk-item">
          <span>{{ opt.label }}</span>
          <span v-if="opt.value === selected">✓</span>
        </JokiSelectOption>
      </JokiSelectList>
    </JokiSelectContent>
  </JokiSelect>
</template>

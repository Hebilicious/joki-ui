<script setup lang="ts" vapor>
import { computed, ref } from "vue";
import {
  JokiCombobox,
  JokiComboboxClear,
  JokiComboboxContent,
  JokiComboboxEmpty,
  JokiComboboxInput,
  JokiComboboxList,
  JokiComboboxOption,
  JokiComboboxTrigger,
} from "joki-ui";

const cities = [
  { value: "hel", label: "Helsinki" },
  { value: "tyo", label: "Tokyo" },
  { value: "par", label: "Paris" },
  { value: "nyc", label: "New York" },
  { value: "sfo", label: "San Francisco" },
] as const;

const chosen = ref<string | null>("hel");
const query = ref("");
const filtered = computed(() =>
  query.value.trim() === ""
    ? cities
    : cities.filter((c) => c.label.toLowerCase().includes(query.value.trim().toLowerCase())),
);
</script>

<template>
  <div class="jk-stack" style="max-width: 280px">
    <JokiCombobox
      v-model="chosen"
      :options="filtered"
      auto-highlight
      @query-change="(q, { reason }) => { if (reason === 'input-change') query = q; }"
    >
      <div class="jk-row" style="gap: 6px; flex-wrap: nowrap">
        <JokiComboboxInput class="jk-input" placeholder="Search city…" aria-label="City" />
        <JokiComboboxClear class="jk-btn" aria-label="Clear">×</JokiComboboxClear>
        <JokiComboboxTrigger class="jk-btn" aria-label="Toggle cities">▾</JokiComboboxTrigger>
      </div>
      <JokiComboboxContent class="jk-panel">
        <JokiComboboxList aria-label="Cities">
          <JokiComboboxOption v-for="(city, index) in filtered" :key="city.value" :index="index" class="jk-item">
            {{ city.label }}
          </JokiComboboxOption>
        </JokiComboboxList>
        <JokiComboboxEmpty class="jk-muted">No matching cities</JokiComboboxEmpty>
      </JokiComboboxContent>
    </JokiCombobox>
    <span class="jk-code-pill">value: {{ chosen ?? "null" }}</span>
  </div>
</template>

<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiAutocomplete,
  JokiAutocompleteClear,
  JokiAutocompleteContent,
  JokiAutocompleteEmpty,
  JokiAutocompleteInput,
  JokiAutocompleteItem,
  JokiAutocompleteList,
} from "joki-ui";

const fruit = ref("");
const items = [
  { value: "apple", label: "Apple" },
  { value: "apricot", label: "Apricot" },
  { value: "blueberry", label: "Blueberry" },
  { value: "mango", label: "Mango" },
  { value: "yuzu", label: "Yuzu" },
] as const;
</script>

<template>
  <div class="jk-stack" style="max-width: 280px">
    <JokiAutocomplete v-model="fruit" :items="items" inline-complete open-on-focus v-slot="{ items: visible }">
      <div class="jk-row" style="gap: 6px; flex-wrap: nowrap">
        <JokiAutocompleteInput class="jk-input" placeholder="Type e.g. ap…" aria-label="Fruit" />
        <JokiAutocompleteClear class="jk-btn" aria-label="Clear">×</JokiAutocompleteClear>
      </div>
      <JokiAutocompleteContent class="jk-panel">
        <JokiAutocompleteList aria-label="Fruit suggestions">
          <JokiAutocompleteItem v-for="(item, index) in visible" :key="item.value" :index="index" class="jk-item">
            {{ item.label }}
          </JokiAutocompleteItem>
        </JokiAutocompleteList>
        <JokiAutocompleteEmpty class="jk-muted">No suggestions</JokiAutocompleteEmpty>
      </JokiAutocompleteContent>
    </JokiAutocomplete>
    <span class="jk-code-pill">text: "{{ fruit }}"</span>
  </div>
</template>
